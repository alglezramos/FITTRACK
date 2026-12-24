/* EVÓ r164–167 · tiempo y resumen de sesiones de fuerza. */
(function(g){
"use strict";
const finite=n=>typeof n==="number"&&Number.isFinite(n);
const nonneg=n=>finite(n)&&n>=0;
const max=(n,m)=>nonneg(n)&&n<=m;
const pos=n=>finite(n)&&n>0;
const obj=x=>x&&typeof x==="object"&&!Array.isArray(x);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=n=>Number(n).toLocaleString("es-CR",{maximumFractionDigits:1});
const seconds=n=>Math.max(0,Math.floor(n/1000));
function duration(s){s=Math.max(0,Math.floor(s));return [Math.floor(s/3600),Math.floor(s%3600/60),s%60].map((n,i)=>i===0?String(n):String(n).padStart(2,"0")).join(":");}
function clock(start=Date.now()){
 let pausedAt=null,paused=0,restAt=null,rest=0;
 const elapsed=(a,b)=>Math.max(0,b-a);
 function stopRest(now=Date.now()){if(restAt!==null){rest+=elapsed(restAt,now);restAt=null;}}
 return {pause(now=Date.now()){if(pausedAt===null){stopRest(now);pausedAt=now;}},resume(now=Date.now()){if(pausedAt!==null){paused+=elapsed(pausedAt,now);pausedAt=null;}},rest(now=Date.now()){if(pausedAt===null&&restAt===null)restAt=now;},stopRest,paused:()=>pausedAt!==null,read(now=Date.now()){const end=pausedAt??now,total=seconds(elapsed(start,end)-paused),r=Math.min(total,seconds(rest+(restAt===null?0:elapsed(restAt,end))));return {elapsed:total,rest:r,active:total-r};}};
}
function snapshot(T){
 return T.list().map(x=>({id:x.id,name:x.name,load:T.isLoad(x.id),n:T.target(x.id).n,done:T.done(x.id),value:Number(T.value(x.id))||0,sets:T.isLoad(x.id)?(T.sets(x.id)||[]).map(z=>({done:!!z?.done,w:Number(z?.w)||0,r:Number(z?.r)||0})):[]}));
}
function summarize(before,after,time,prior={},current={}){
 const old=new Map(before.map(x=>[x.id,x])),exercises=[],records=[];
 let totalSets=0,totalReps=0,volumeLb=0,completed=0;const recorded=new Set();
 for(const x of after){
  const b=old.get(x.id);if(!b)continue;
  if(x.load){
   const rows=x.sets.filter((z,i)=>z.done&&pos(z.w)&&pos(z.r)&&(!b.sets[i]?.done||b.sets[i].w!==z.w||b.sets[i].r!==z.r));
   if(!rows.length)continue;recorded.add("load:"+x.id.replace(/^custom-\d+-/,""));
   const vol=rows.reduce((n,z)=>n+z.w*z.r,0),reps=rows.reduce((n,z)=>n+z.r,0);
   totalSets+=rows.length;totalReps+=reps;volumeLb+=vol;
   if(x.sets.length>=x.n&&x.sets.every(z=>z.done)&&!b.done)completed++;
   exercises.push({name:x.name,sets:rows.length,reps,volumeLb:vol});
  }else if(x.done&&(!b.done||x.value!==b.value)){completed+=b.done?0:1;exercises.push({name:x.name,sets:0,reps:0,volumeLb:0});}
 }
 for(const [id,r] of Object.entries(current)){const old=prior[id];if(recorded.has(id)&&old&&r.value>old.value+1e-8&&r.date===r.on)records.push({name:r.name,value:r.value,unit:r.unit});}
 return {...time,totalSets,totalReps,volumeLb,completed,exercises,records};
}
function recordMap(records,date){return Object.fromEntries(records.filter(r=>r.best).map(r=>[r.id,{name:r.name,value:r.best.value,date:r.best.date,unit:r.unit,on:date}]));}
function validateHistory(h){
 if(!Array.isArray(h)||h.length>5000)throw Error("Historial de sesiones inválido");
 const ids=new Set();
 for(const x of h){
  if(!obj(x)||typeof x.id!=="string"||!/^ws-[a-z0-9-]{1,80}$/.test(x.id)||ids.has(x.id)||typeof x.name!=="string"||x.name.length>120||typeof x.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||!max(x.elapsed,86400*7)||!max(x.rest,x.elapsed)||!max(x.active,x.elapsed)||x.active+x.rest!==x.elapsed||!max(x.totalSets,10000)||!max(x.totalReps,2000000)||!max(x.volumeLb,4e9)||!max(x.completed,1000)||!Array.isArray(x.exercises)||x.exercises.length>1000||x.exercises.some(e=>!obj(e)||typeof e.name!=="string"||e.name.length>160||!max(e.sets,10000)||!max(e.reps,2e6)||!max(e.volumeLb,4e9))||!Array.isArray(x.records)||x.records.length>1000||x.records.some(r=>!obj(r)||typeof r.name!=="string"||r.name.length>160||!pos(r.value)||!["lb","km","min"].includes(r.unit)))throw Error("Resumen de sesión inválido");
  ids.add(x.id);
 }
 return h;
}
function report(s,unit="lb"){
 const v=n=>fmt(unit==="kg"?n/2.20462:n)+" "+unit;
 return '<div class="evo-session-summary"><h2>Entrenamiento registrado</h2><p>'+esc(s.name)+' · '+esc(s.date)+'</p><div class="evo-session-metrics"><div><small>Duración sin pausas</small><b>'+duration(s.elapsed)+'</b></div><div><small>Tiempo sin descanso</small><b>'+duration(s.active)+'</b></div><div><small>Descanso</small><b>'+duration(s.rest)+'</b></div><div><small>Volumen de series nuevas</small><b>'+v(s.volumeLb)+'</b></div><div><small>Series registradas</small><b>'+s.totalSets+'</b></div><div><small>Repeticiones</small><b>'+s.totalReps+'</b></div><div><small>Ejercicios registrados</small><b>'+s.exercises.length+'</b></div><div><small>Ejercicios completados</small><b>'+s.completed+'</b></div></div>'+(s.records.length?'<h3>Récords personales</h3><ul>'+s.records.map(r=>'<li>'+esc(r.name)+' · '+(r.unit==="lb"?v(r.value):fmt(r.value)+" "+esc(r.unit))+'</li>').join("")+'</ul>':'')+'<p class="tiny subtle">Solo se cuentan series añadidas o modificadas durante esta sesión. El volumen es carga × repeticiones; el tiempo sin descanso no mide esfuerzo fisiológico.</p></div>';
}
function history(h,unit){if(!Array.isArray(h)||!h.length)return "";return '<details class="evo-session-history"><summary>Sesiones recientes · '+h.length+'</summary>'+h.slice(-10).reverse().map(x=>'<details><summary>'+esc(x.date)+' · '+esc(x.name)+' · '+duration(x.elapsed)+'</summary>'+report(x,unit)+'</details>').join("")+'</details>';}
g.EvoSession={clock,duration,snapshot,summarize,recordMap,validateHistory,report,history};
})(typeof window==="undefined"?globalThis:window);