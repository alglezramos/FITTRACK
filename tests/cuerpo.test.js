"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./harness");
const row = (x = {}) => ({ id: "do1", region: "Rodilla derecha", title: "Prueba", phase: "Activa", pain: 4, day: "2026-01-05", ...x });
const base = (injuries) => ({ start: "2026-01-05", initialWeight: 80, weeks: {}, sessions: [], diary: {}, injuries });
test("r150: valida los registros del muñequito", () => {
  const { FitCore } = load(["store.js", "macros.js", "core.js", "calendar.js"], { storage: {} });
  assert.ok(FitCore.validate(base([row(), row({ id: "do2", pain: null, region: "" })])));
  for (const bad of [[row({ pain: 11 })], [row({ phase: "x" })], [row({ day: "2026-02-31" })], [row(), row()], {}])
    assert.throws(() => FitCore.validate(base(bad)), /dolor/);
});

const model=()=>load(['body-progress.js']).EvoBodyProgress;
test('controles conservan el registro anterior y ordenan por fecha, no por entrada',()=>{
  const m=model(),old=row({pain:7});
  const next=m.append(old,{id:old.id,title:old.title,region:old.region,day:old.day},{id:'c1',day:'2026-01-10',pain:2,phase:'En recuperación'});
  assert.equal(old.history,undefined);
  assert.equal(next.history.length,2);
  assert.equal(next.history[0].pain,7);
  const backdated=m.append(next,{}, {id:'c2',day:'2026-01-08',pain:null,phase:'Activa'});
  assert.equal(m.current(backdated).pain,2);
  assert.equal(m.latest(backdated).day,'2026-01-10');
  assert.equal(m.observations(backdated)[1].pain,null);
});
test('colores distinguen intensidad ausente, cero, resuelta y sin clasificar',()=>{
  const m=model();
  assert.equal(m.color([row({pain:null})]),'#a78bfa');
  assert.equal(m.color([row({pain:0})]),'#7dd3fc');
  assert.equal(m.color([row({phase:'Resuelta'})]),'#59cbd2');
  assert.equal(m.color([row({phase:'Sin clasificar'})]),'#a78bfa');
  assert.equal(m.color([row({pain:null}),row({pain:8})]),'#ff5a64');
});
test('comparación no convierte segmentos faltantes en cero',()=>{
  const m=model();
  assert.equal(m.difference(null,4),null);
  assert.equal(m.difference(4,undefined),null);
  assert.equal(m.difference(0,2.5),2.5);
  assert.equal(m.difference(3.4,3.1),-.3);
});
test('validación de controles: fechas, ids, rangos y notas',()=>{
  const {FitCore}=load(['store.js','macros.js','core.js','calendar.js']);
  const control={id:'c1',day:'2026-01-06',phase:'Activa',pain:null};
  assert.ok(FitCore.validate(base([row({history:[control]})])));
  for(const history of [[],[control,control],[{...control,day:'2026-01-04'}],[{...control,pain:11}],[{...control,pain:'4'}],[{...control,notes:'x'.repeat(301)}],[{...control,recordedAt:'nonsense'}]])
    assert.throws(()=>FitCore.validate(base([row({history})])),/dolor/);
});
test('historial se conserva tras guardar y volver a abrir FitStore',()=>{
  const {memoryStorage}=require('./harness');
  const storage=memoryStorage({});
  const p=base([model().append(row(),{}, {id:'c1',day:'2026-01-08',pain:0,phase:'Resuelta'})]);
  const first=load(['store.js'],{storage});
  assert.notEqual(first.FitStore.set('program',p),false);
  const second=load(['store.js','macros.js','core.js','calendar.js'],{storage});
  const saved=second.FitStore.get('program');
  assert.equal(saved.injuries[0].history.length,2);
  assert.ok(second.FitCore.validate(saved));
});
test('controles añadidos en dos dispositivos se combinan sin perder observaciones',()=>{
  const m=model(),old=row();
  const a=m.append(old,{}, {id:'a',day:'2026-01-08',pain:4,phase:'Activa'});
  const b=m.append(old,{}, {id:'b',day:'2026-01-09',pain:2,phase:'En recuperación'});
  const {FitCloud}=load(['store.js','cloud.js']);
  const merged=FitCloud._merge({program:base([old])},{program:base([a])},{program:base([b])},true);
  assert.equal(merged.program.injuries[0].history.length,3);
  assert.equal(m.current(merged.program.injuries[0]).pain,2);
});
