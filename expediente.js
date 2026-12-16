// r137. Una sola instantánea autenticada. Ningún dato clínico se escribe en FitStore.
const HealthVault = (() => {
  const limit = 32 * 1024 * 1024;
  const types = ['Laboratorio','Diagnóstico por imágenes','Lesiones','Medicamentos','Documentos','Composición corporal'];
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
      if(r.kind==='Composición corporal'){
        check(r.metrics && typeof r.metrics==='object' && !Array.isArray(r.metrics) && Object.keys(r.metrics).length);
        for(const [name,n] of Object.entries(r.metrics))check(['BodyMass','BodyFatPercentage','LeanBodyMass','BodyMassIndex','WaistCircumference','MuscleMass','Water'].includes(name)&&Number.isFinite(n)&&n>0&&(!['BodyFatPercentage','Water'].includes(name)||n<=100),'Revisá las mediciones corporales.');
      }
      if(r.kind==='Lesiones'){
        if(r.region!=null)check(text(r.region));
        if(r.phase!=null)check(['Activa','En recuperación','Resuelta','Sin clasificar'].includes(r.phase));
        if(r.pain!=null)check(Number.isInteger(r.pain)&&r.pain>=0&&r.pain<=10,'El dolor debe estar entre 0 y 10.');
      }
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
  async function originalSeal(vault,data) {
    const bytes=encoder.encode(JSON.stringify(valid(data)));
    check(bytes.length<=limit,'Se superaron los 32 MB del expediente cifrado. Reducí los adjuntos antes de guardar.');
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const body=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:magic},vault.key,bytes);
    return new Blob([magic,vault.salt,iv,body],{type:'application/octet-stream'});
  }
  async function originalOpen(file,secret) {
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
  // V2: una clave aleatoria para los datos, protegida por tres accesos independientes.
  const prefix=encoder.encode('EVO-MED-2');
  const random=n=>crypto.getRandomValues(new Uint8Array(n));
  const aes=bytes=>crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt']);
  const abc='alba alma alto ancla arena arco arpa arte ave azul bahia barco base beso bola bosque brisa brote buho cafe caja calma campo canto capa casa cedro cielo cine cima claro cobre coco colina copa coral costa cruz dado dama delta dia disco eco elfo faro feria flor foco fondo frio fruta fuego gala gato globo gol gota hoja hielo isla jardin joya lago lana lapiz lata lava leche lima lobo luna luz madre mano mapa mar mesa miel mono monte nube ola oro oso pan papel pato paz perla pino playa pluma polvo prado puente puerto rama rayo red reina rio roca rosa ruta sal salto selva silla sol sombra sur taza tela tierra tigre torre tren uva valle vela verde vida viento villa vino vista voz viaje'.split(' ');
  function phrase(){
    check(abc.length>=128 && new Set(abc).size===abc.length);
    return Array.from(random(24),n=>abc[n&127]).join(' ');
  }
  const normalize=s=>s.trim().toLowerCase().split(/\s+/).join(' ');
  async function wrap(raw,secret,kind){
    const salt=random(16),iv=random(12),key=await derive(secret,salt);
    const box=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(kind)},key,raw);
    return {salt:b64(salt),iv:b64(iv),box:b64(new Uint8Array(box))};
  }
  async function unwrap(header,secret,kind){
    const slot=header[kind];
    const key=await derive(kind==='words'?normalize(secret):secret,un64(slot.salt));
    return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(slot.iv),additionalData:encoder.encode(kind)},key,un64(slot.box)));
  }
  async function enroll(data,password,factor,words){
    check(/^[a-f0-9]{64}$/.test(factor) && (!words || words.split(' ').length===24));
    const raw=random(32);
    try{
      const header={pass:await wrap(raw,password,'pass'),mail:await wrap(raw,factor,'mail')};
      if(words)header.words=await wrap(raw,words,'words');
      return {key:await aes(raw),header,data};
    }finally{raw.fill(0)}
  }
  async function replacePassword(v,secret,kind,password){
    if(!v.header){
      check(kind==='pass');
      return {...await create(password),data:v.data};
    }
    const raw=await unwrap(v.header,secret,kind);
    try{return {...v,header:{...v.header,pass:await wrap(raw,password,'pass')}}}
    finally{raw.fill(0)}
  }
  async function enabled(file){
    if(!file)return false;
    const head=new Uint8Array(await file.slice(0,9).arrayBuffer());
    return prefix.every((c,i)=>head[i]===c);
  }
  async function seal(vault,data){
    if(!vault.header)return originalSeal(vault,data);
    const plain=encoder.encode(JSON.stringify(valid(data)));
    check(plain.length<=limit,'No hay espacio suficiente en el expediente.');
    const meta=encoder.encode(JSON.stringify(vault.header));
    const len=new Uint8Array([meta.length>>8,meta.length&255]);
    const aad=new Uint8Array([...prefix,...len,...meta]),iv=random(12);
    const body=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},vault.key,plain);
    return new Blob([aad,iv,body],{type:'application/octet-stream'});
  }
  async function open(file,secret,kind='pass'){
    check(['pass','mail','words'].includes(kind));
    if(!await enabled(file)){
      check(kind==='pass','Este expediente o copia todavía no tiene recuperación activada. Usá su contraseña original.');
      return originalOpen(file,secret);
    }
    check(file.size<=limit+2087,'Tamaño de copia incorrecto.');
    try{
      const bytes=new Uint8Array(await file.arrayBuffer()),end=11+bytes[9]*256+bytes[10];
      check(end<=2059 && bytes.length>end+28);
      const header=JSON.parse(new TextDecoder().decode(bytes.subarray(11,end)));
      let key=secret;
      if(typeof secret==='string'){
        const raw=await unwrap(header,secret,kind);
        try{key=await aes(raw)}finally{raw.fill(0)}
      }
      const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.subarray(end,end+12),additionalData:bytes.subarray(0,end)},key,bytes.subarray(end+12));
      return {key,header,data:valid(JSON.parse(new TextDecoder().decode(plain)))};
    }catch{throw Error('Los datos de acceso no coinciden o la copia está dañada. No se realizó ningún cambio.')}
  }
  // Cada medición conserva la referencia de su propio informe. No inferir límites.
  function rangeStatus({value,range,unit}){
    if(!Number.isFinite(value)||!range?.trim())return null;
    let s=range.trim().replace(/−/g,'-').replace(/≤/g,'<=').replace(/≥/g,'>=');
    const suffix=unit?.trim();
    if(suffix && !/^[\d.,+-]+$/.test(suffix) && s.endsWith(suffix))s=s.slice(0,-suffix.length).trim();
    s=s.replace(/^hasta\s+/i,'<=').replace(/^menor\s+(que|de)\s+/i,'<')
       .replace(/^mayor\s+(que|de)\s+/i,'>').replace(/,/g,'.');
    const pair=s.match(/^(-?\d+(?:\.\d+)?)\s*(?:-|–|—|a)\s*(-?\d+(?:\.\d+)?)$/i);
    if(pair){
      const low=Number(pair[1]),high=Number(pair[2]);
      if(low>high||!Number.isFinite(low)||!Number.isFinite(high))return null;
      return value<low?'low':value>high?'high':'in';
    }
    const bound=s.match(/^(<=?|>=?)\s*(-?\d+(?:\.\d+)?)$/);
    if(!bound)return null;
    const op=bound[1],n=Number(bound[2]);
    if(!Number.isFinite(n))return null;
    if(op[0]==='<')return value>n||(value===n&&op==='<')?'high':'in';
    return value<n||(value===n&&op==='>')?'low':'in';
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
  return {rangeStatus,phrase,enroll,replacePassword,enabled,types,un64,attach,create,open,seal,groups,lines,check};
})();
