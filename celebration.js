/* r166 · celebraciones no intrusivas, sin recompensas por subir carga. */
(function(g){
"use strict";
const today=()=>{const d=new Date();return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};
const snapshot=()=>{const p=g.FitStore.get("program")||{},s=g.FitStore.get("strength")||{},date=today();return {awards:{...(p.evoAwards||{})},records:g.EvoSession.recordMap(g.EvoPerformance.records(p,s,date,[...EXERCISES,...(g.EvoCatalog||[])]),date)};};
function changes(before,after,date){
 const out=[];
 for(const [id,a] of Object.entries(after.awards))if(!before.awards[id]&&a.date===date)out.push({key:id,text:a.name,type:a.type==="challenge"?"Reto completado":"Medalla desbloqueada"});
 for(const [id,r] of Object.entries(after.records)){const old=before.records[id];if(old&&r.date===date&&r.value>old.value+1e-8)out.push({key:id+":"+date+":"+r.value,text:r.name,type:"Nuevo récord personal"});}
 return out;
}
let prior=snapshot(),seen=new Set(),pending=false,timer;
function show(items){
 let el=document.getElementById("evoCelebrate");
 if(!el){el=document.createElement("div");el.id="evoCelebrate";el.setAttribute("role","status");document.body.append(el);}
 el.replaceChildren();const mark=document.createElement("span");mark.className="evo-celebrate-mark";mark.textContent="✦";mark.setAttribute("aria-hidden","true");const content=document.createElement("div"),title=document.createElement("strong"),details=document.createElement("div"),close=document.createElement("button");
 title.textContent=items.length===1?items[0].type:items.length+" nuevos reconocimientos";details.textContent=items.slice(0,3).map(x=>x.text).join(" · ");close.textContent="×";close.setAttribute("aria-label","Cerrar reconocimiento");close.onclick=()=>{el.hidden=true;};
 content.append(title,details);el.append(mark,content,close);el.hidden=false;el.classList.remove("evo-celebrate-in");void el.offsetWidth;el.classList.add("evo-celebrate-in");clearTimeout(timer);timer=setTimeout(()=>{el.hidden=true;},7000);
}
g.addEventListener("evo:saved",e=>{if(!["program","strength"].includes(e.detail?.part)||pending)return;pending=true;setTimeout(()=>{pending=false;try{const next=snapshot(),items=changes(prior,next,today()).filter(x=>!seen.has(x.key));prior=next;for(const x of items)seen.add(x.key);if(items.length)show(items);}catch{}},50);});
g.EvoCelebration={changes};
})(window);