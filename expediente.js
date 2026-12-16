// r137. Una sola instantánea autenticada. Ningún dato clínico se escribe en FitStore.
const HealthVault = (() => {
  const limit = 32 * 1024 * 1024;
  const types = ['Laboratorio','Diagnóstico por imágenes','Lesiones','Medicamentos','Documentos'];
  const encoder = new TextEncoder();
  const magic = encoder.encode('EVO-MED-1');
  function check(ok, msg='Formato de expediente no válido.') { if (!ok) throw Error(msg); }
  const b64 = bytes => {
    let text = '';
    for (let i=0;i<bytes.length;i+=24576) text += btoa(String.fromCharCode(...bytes.subarray(i,i+24576)));
    return text;
  };
  const un64 = str => Uint8Array.from(atob(str), c => c.charCodeAt(0));
  function detect(bytes) {
    if ([37,80,68,70,45].every((v,i)=>bytes[i]===v)) return 'application/pdf';
    if ([255,216,255].every((v,i)=>bytes[i]===v)) return 'image/jpeg';
    if ([137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)) return 'image/png';
    throw Error('Formato no reconocido. Usá PDF, JPG o PNG.');
  }
  async function attach(file) {
    check(file.size>0 && file.size<=12*1024*1024,'Cada archivo debe tener contenido y pesar como máximo 12 MB.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    return { name:file.name, type:detect(bytes), data:b64(bytes) };
  }
  function valid(data) {
    check(data && data.profile && Array.isArray(data.items));
    const text = s => typeof s === 'string';
    const unique = new Set();
    for (const k of ['background','surgeries','allergies']) check(text(data.profile[k]));
    for (const r of data.items) {
      check(['id','kind','title','day','provider','zone','notes','schedule'].every(k=>text(r[k])));
      check(!unique.has(r.id) && r.id.length>0 && types.includes(r.kind) && /^\d{4}-\d\d-\d\d$/.test(r.day) && r.title.trim());
      unique.add(r.id);
      check(Array.isArray(r.files) && Array.isArray(r.values));
      for (const f of r.files) check(text(f.name) && text(f.data) && detect(un64(f.data))===f.type);
      for (const v of r.values) check(text(v.name) && v.name.trim() && text(v.unit) && v.unit.trim() && text(v.range) && Number.isFinite(v.value));
    }
    return data;
  }
  async function derive(password,salt) {
    check(password.length>=12 && password.trim().length>=12,'Usá al menos 12 caracteres sin contar espacios exteriores.');
    const raw=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},raw,
      {name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  async function create(password) {
    const salt=crypto.getRandomValues(new Uint8Array(16));
    return {salt,key:await derive(password,salt),data:{profile:{background:'',surgeries:'',allergies:''},items:[]}};
  }
  async function seal(vault,data) {
    const bytes=encoder.encode(JSON.stringify(valid(data)));
    check(bytes.length<=limit,'Se superaron los 32 MB del expediente cifrado. Reducí los adjuntos antes de guardar.');
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const body=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:magic},vault.key,bytes);
    return new Blob([magic,vault.salt,iv,body],{type:'application/octet-stream'});
  }
  async function open(file,secret) {
    check(file && file.size<=limit+53 && file.size>=53,'Tamaño de copia no válido.');
    const bytes=new Uint8Array(await file.arrayBuffer());
    check(magic.every((v,i)=>bytes[i]===v),'Elegí una copia .evo de EVÓ Health.');
    const salt=bytes.slice(9,25), iv=bytes.slice(25,37);
    const key=typeof secret==='string'?await derive(secret,salt):secret;
    try {
      const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:magic},key,bytes.subarray(37));
      return {key,salt,data:valid(JSON.parse(new TextDecoder().decode(plain)))};
    } catch { throw Error('Contraseña incorrecta o copia dañada. No se modificaron los datos.'); }
  }
  function groups(items) {
    const map=new Map();
    for(const r of items) for(const v of r.values){
      const key=JSON.stringify([v.name.trim().toLowerCase().normalize('NFC'),v.unit.trim()]);
      if(!map.has(key))map.set(key,[]);
      map.get(key).push({...v,day:r.day,provider:r.provider});
    }
    for(const rows of map.values())rows.sort((a,b)=>a.day.localeCompare(b.day));
    return [...map.values()];
  }
  function lines(text) {
    const rows=[];
    for(const line of text.split(/\r?\n/)){
      const m=line.trim().match(/^([^:;]{1,80}?)\s*[:;]?\s+(-?\d+(?:[.,]\d+)?)\s*([a-zA-Zµμ%/][^\s;]{0,30})(?:\s+(.*))?$/);
      if(m && !/[<>=]/.test(m[1]))rows.push({name:m[1].trim(),value:m[2].replace(',','.'),unit:m[3],range:m[4]||''});
    }
    return rows;
  }
  return {types,un64,attach,create,open,seal,groups,lines,check};
})();
