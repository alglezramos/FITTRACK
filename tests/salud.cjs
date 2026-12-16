// Ejecutar con Node 22 o posterior: node tests/salud.cjs
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const source=fs.readFileSync(path.resolve(__dirname,'../expediente.js'),'utf8');
const V=new Function(source+';return HealthVault')();
(async()=>{
  const password='contraseña de prueba 137';
  const v=await V.create(password);
  const files=[];
  for(const [name,type,bytes] of [
    ['prueba.pdf','application/pdf',[37,80,68,70,45,49,46,52]],
    ['b.png','image/png',[137,80,78,71,13,10,26,10]],
    ['c.jpg','image/jpeg',[255,216,255,219]]
  ]){
    const arr=new Uint8Array(51000);arr.set(bytes);arr[50999]=200;
    const f=await V.attach(new File([arr],name));files.push(f);
    assert.equal(f.type,type);assert.deepEqual(V.un64(f.data),arr);
  }
  await assert.rejects(V.attach(new File(['texto'],'falso.pdf')));
  await assert.rejects(V.attach({size:13*1024*1024}));
  const row={id:'uno',title:'Prueba local',day:'2026-10-01',provider:'',notes:'',zone:'',schedule:'',kind:'Laboratorio',files,values:[{name:'Glucosa',unit:'mg/dL',range:'70–100',value:92}]};
  v.data.items.push(row);
  const enc=await V.seal(v,v.data);
  const bytes=Buffer.from(await enc.arrayBuffer());
  for(const label of ['Prueba local','prueba.pdf','Glucosa',password])assert(!bytes.includes(label));
  assert.deepEqual((await V.open(enc,password)).data,v.data);
  assert.deepEqual((await V.open(enc,v.key)).data,v.data);
  await assert.rejects(V.open(enc,'otra contraseña incorrecta'));
  bytes[70]^=1;await assert.rejects(V.open(new Blob([bytes]),password));
  await assert.rejects(V.open(enc.slice(0,-1),password));
  assert.notDeepEqual(bytes.subarray(25,37),Buffer.from(await (await V.seal(v,v.data)).arrayBuffer()).subarray(25,37));
  assert.equal(V.lines('Glucosa 92 mg/dL\nColesterol 150,5 mg/dL 120-200\nPDF').length,2);
  assert.equal(V.lines('Colesterol 150,5 mg/dL')[0].value,'150.5');
  const groups=V.groups([row,{...row,day:'2026-01-02'},{...row,values:[{name:'glucosa',unit:'mmol/L',value:5}]}]);
  assert.equal(groups.length,2);assert.equal(groups[0][0].day,'2026-01-02');
  console.log('OK · Adjuntos, cifrado, restauración, integridad, texto y evolución');
})().catch(e=>{console.error(e);process.exitCode=1});

// Comparar con la referencia del mismo examen, sin usar umbrales globales.
for(const [value,range,expected] of [
  [69,'70–100','low'],[70,'70-100','in'],[100,'70 - 100','in'],[101,'70—100','high'],
  [2.2,'2,3 a 4,5','low'],[4.5,'2.3 - 4.5 mg/dL','in'],[-3,'−2 - −1','low'],
  [40,'≥ 40','in'],[40,'>40','low'],[39,'>=40','low'],[200,'< 200','high'],
  [200,'≤200','in'],[201,'<=200','high'],[1,'menor de 1','high'],[2,'mayor que 2','low'],
  [1,'hasta 1','in'],[95,'80–90','high'],[95,'90–110','in'],[120,'70-100 mmol/L',null],
  [12,'',null],[12,'Negativo',null],[12,'100-70',null],[12,'1-2 o 4-5',null],[NaN,'1-2',null]
])assert.equal(V.rangeStatus({value,range,unit:'mg/dL'}),expected,range);
console.log('OK · Rangos, límites, decimales y referencias no comparables');
