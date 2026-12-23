const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f+'.js'),'utf8');
const panel=new Function(read('cuerpo')+read('salud-panel')+';return EvoHealthPanel')();
const vault=new Function(read('expediente')+';return HealthVault')();
const basic={id:'a',title:'Control',day:'2026-12-15',kind:'Composición corporal',metrics:{BodyMass:78,Water:55},files:[],provider:'Báscula',schedule:'',zone:'',notes:'',values:[]};
const injury={...basic,kind:'Lesiones',id:'b',zone:'Hombro izquierdo',phase:'En recuperación',pain:0};
delete injury.metrics;
const data=panel.readings([basic],[
  {date:'2026-12-15 09:00:00 -0600',type:'BodyMass',unit:'kg',value:82,source:'Báscula'},
  {date:'2026-12-14 08:30:00 -0600',type:'BodyFatPercentage',unit:'%',value:27,source:'Báscula'},
  {date:'2026-12-14 09:30:00 -0600',type:'BodyFatPercentage',unit:'%',value:26,source:'Báscula'}
],{start:'2026-12-14',weeks:{1:{weight1:79,weight4:80,weight2:77}}},'2026-12-15');
assert.deepEqual(data.BodyMass.map(r=>r.value),[79,78]);
assert.equal(data.BodyFatPercentage[0].value,26);
assert.equal(data.Water[0].value,55);
assert.deepEqual(data.MuscleMass,[]);
assert.equal(panel.regionOf(injury),'Hombro izquierdo');
assert.equal(panel.regionOf({zone:'rodilla DERECHA'}),'Rodilla derecha');
assert.equal(panel.regionOf({zone:'Hombro'}),'');
assert.equal(panel.label('Muñeca',false),'Muñeca derecha');
assert.equal(panel.label('Lumbar',true),'Lumbar');
assert.equal(panel.regions.length,new Set(panel.regions).size);
console.log('OK · Fuentes, fechas, prioridades y '+panel.regions.length+' regiones corporales');
(async()=>{
 const v=await vault.create('ejemplo-para-pruebas');
 const data={...v.data,items:[basic,injury]};
 const copy=await vault.seal(v,data);
 assert.deepEqual((await vault.open(copy,v.key)).data,data);
 await assert.rejects(vault.seal(v,{...data,items:[{...injury,pain:11}]}));
 await assert.rejects(vault.seal(v,{...data,items:[{...basic,metrics:{Water:110}}]}));
 console.log('OK · Validación y recuperación de mediciones y lesiones cifradas');
})().catch(e=>{console.error(e);process.exitCode=1});
