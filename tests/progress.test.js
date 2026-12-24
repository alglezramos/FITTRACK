const test=require('node:test');
const assert=require('node:assert/strict');
const {load}=require('./harness');
function app(){return load(['store.js','macros.js','core.js','progress-model.js']);}
test('progress: unknown and provisional energy do not count as confirmed zero',()=>{
 const {FitProgressModel:M}=app();const p={diary:{'2026-11-01':{meals:[{kcal:1800}],whoop:2200,closed:false},'2026-11-02':{meals:[{kcal:2300}],whoop:2000,closed:true}}};
 const a=M.energy(p,['2026-11-01','2026-11-02','2026-11-03'],'2026-11-03');
 assert.equal(a[0].value,400);assert.equal(a[0].confirmed,null);assert.equal(a[1].confirmed,-300);assert.equal(a[2].value,null);
});
test('progress: moving average uses recorded weights only and needs two samples',()=>{
 const {FitProgressModel:M}=app(), weights={'2026-11-01':85,'2026-11-03':83};
 const a=M.weights(M.days('2026-11-01',10),d=>weights[d]??null);
 assert.equal(a[1].value,null);assert.equal(a[1].average,null);assert.equal(a[2].average,84);assert.equal(a[8].average,null);
});
test('progress: cardio sums duration, includes judo and ignores other weeks',()=>{
 const {FitProgressModel:M}=app();const p={sessions:[{date:'2026-11-01',mode:'Nadar',minutes:30},{date:'2026-11-01',mode:'Correr',minutes:40},{date:'2026-11-01',mode:'Judo',minutes:90},{date:'2026-11-02',mode:'Correr',minutes:100}]};
 const a=M.cardio(p,['2026-11-01']);assert.equal(a.minutes,160);assert.equal(a.by.Judo,90);assert.equal(a.judo,90);assert.equal(a.judoDays,1);
});
test('progress: per-exercise load and volume include archives, only completed sets',()=>{
 const {FitProgressModel:M}=app();const st={sets:{'ex-w2-d0':[{w:30,r:10,done:true,d:'2026-11-09'},{w:40,r:10,done:false,d:'2026-11-09'}],'other-w2-d0':[{w:100,r:10,done:true,d:'2026-11-09'}]},archive:[{id:'ex',date:'2026-11-02',sets:[{w:20,r:12,done:true}]}]};
 const a=M.sessions(st,'ex');assert.equal(a.length,2);assert.equal(a[0].volume,240);assert.equal(a[1].load,30);assert.equal(a[1].volume,300);
});
test('portion preview: scales every nutrient and ingredient without changing source or nulls',()=>{
 const {FitProgressModel:M}=app(),m={kcal:200,macros:{protein:20,fiber:null},items:[{qty:100,kcal:200,macros:{protein:20,fiber:null}}]};
 const n=M.scaleMeal(m,.5);assert.equal(n.kcal,100);assert.equal(n.macros.protein,10);assert.equal(n.macros.fiber,null);assert.equal(n.items[0].qty,50);assert.equal(m.kcal,200);
});
