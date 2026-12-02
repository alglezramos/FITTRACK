/* r121: Read-only chart calculations. Never migrate or write a diary. */
window.FitProgressModel = (() => {
  const days = (start, n) => Array.from({length:n}, (_,i)=>FitCore.datePlus(start,i));
  function weights(dates, weightOn) {
    return dates.map(date => {
      const values=days(FitCore.datePlus(date,-6),7).map(weightOn).filter(v=>v!=null && v>0);
      return {date,value:weightOn(date),average:values.length>=2?values.reduce((a,b)=>a+b,0)/values.length:null,count:values.length};
    });
  }
  function energy(p, dates, today) {
    return dates.map(date=>{
      const d=p.diary?.[date], future=date>today;
      return {date,value:future?null:FitCore.balance(d||{}),confirmed:future?null:FitCore.confirmed(d||{}),future,
        intake:d?FitCore.intake(d):null,whoop:d&&FitCore.has(d.whoop)?Number(d.whoop):null};
    });
  }
  function sessions(st,id) {
    const out=[];
    const add=(sets,fallback)=>{
      for(const z of sets||[]) if(z?.done && Number(z.w)>0 && Number(z.r)>0 && FitCore.validDate(z.d||fallback))
        out.push({date:z.d||fallback,w:Number(z.w),r:Number(z.r)});
    };
    for(const [key,sets] of Object.entries(st.sets||{})) {
      const m=/^(.*)-w\d+(?:-d\d)?$/.exec(key); if(m?.[1]===id) add(sets);
    }
    for(const a of st.archive||[]) if(a.id===id) add(a.sets,a.date);
    const map=new Map();
    for(const z of out) {if(!map.has(z.date))map.set(z.date,[]);map.get(z.date).push(z);}
    return [...map].sort(([a],[b])=>a.localeCompare(b)).map(([date,sets])=>({date,sets,load:Math.max(...sets.map(s=>s.w)),volume:sets.reduce((n,s)=>n+s.w*s.r,0)}));
  }
  function cardio(p, dates) {
    const allowed=new Set(dates), by={}; let judo=0; const jd=new Set();
    const entries=(p.sessions||[]).filter(s=>allowed.has(s.date));
    for(const s of entries) {
      if(s.mode==='Judo'){judo+=Math.max(0,Number(s.minutes)||0);jd.add(s.date);}
      else by[s.mode]=(by[s.mode]||0)+Math.max(0,Number(s.minutes)||0);
    }
    return {by,minutes:Object.values(by).reduce((a,b)=>a+b,0),judo,judoDays:jd.size,entries};
  }
  function scaleMeal(src,factor) {
    const m=JSON.parse(JSON.stringify(src));
    const scale=(o,keys)=>{for(const k of keys) if(typeof o?.[k]==='number' && Number.isFinite(o[k]))o[k]*=factor;};
    scale(m,['kcal']);scale(m.macros,['protein','carbs','fat','fiber']);
    for(const i of m.items||[]){scale(i,['qty','kcal']);scale(i.macros,['protein','carbs','fat','fiber']);}
    return m;
  }
  return {days,weights,energy,sessions,cardio,scaleMeal};
})();
