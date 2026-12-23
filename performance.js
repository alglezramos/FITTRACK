/* EVÓ r155–156 · Historial de marcas y experiencia calculados desde los registros.
   Las marcas de fuerza son la carga registrada (no 1RM); no se premia aumentar la carga. */
(function(g){
  "use strict";
  const arr=x=>Array.isArray(x)?x:[];
  const entries=x=>Object.entries(x||{});
  const positive=x=>Number.isFinite(Number(x))&&Number(x)>0?Number(x):0;
  const validDate=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T00:00:00Z"))&&new Date(d+"T00:00:00Z").toISOString().slice(0,10)===d;
  const fmt=n=>Number(n).toLocaleString("es-CR",{maximumFractionDigits:1});
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const localToday=()=>{const d=new Date();return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};
  function records(program={},strength={},today=localToday(),catalog=[...arr(g.EXERCISES),...arr(g.EvoCatalog)]){
    const byId=new Map(catalog.filter(x=>x?.id&&x.name).map(x=>[x.id,x]));
    const groups=new Map();
    const add=(id,name,category,unit,date,value)=>{
      if(!validDate(date)||date>today||!positive(value))return;
      if(!groups.has(id))groups.set(id,{id,name,category,unit,days:new Map()});
      const days=groups.get(id).days;
      days.set(date,Math.max(value,days.get(date)||0));
    };
    const move=(id,date,value)=>{
      const clean=String(id||"").replace(/^custom-\d+-/,"");
      const x=byId.get(clean);
      if(!x||x.unit)return;
      // Los ejercicios con el mismo id se comparan aunque cambie la rutina.
      add("load:"+clean,x.name,"Fuerza","lb",date,value);
    };
    const sources=[...arr(program.cycles).map(c=>({p:c?.program||{},s:c?.strength||{},archived:true})),{p:program,s:strength,archived:false}];
    const sport={"Correr":"Running","Nadar":"Natación","Hiking":"Hiking","Rucking":"Rucking"};
    for(const {p,s,archived} of sources){
      // Los ciclos r106+ archivan la fuerza ya normalizada a lb; el estado antiguo
      // sin unidad se excluye hasta que la migración de la app haya terminado.
      const weightIsKnown=s.weightUnit==="lb" || (archived && !s.weightUnit && strength.weightUnit==="lb");
      if(weightIsKnown){
        const fromSets=(id,sets,fallback)=>{
          for(const z of arr(sets))if(z?.done)move(id,validDate(z.d)?z.d:fallback,positive(z.w));
        };
        for(const [k,sets] of entries(s.sets)){
          const m=/^(.*)-w\d+(?:-d\d)?$/.exec(k);if(m)fromSets(m[1],sets,s.completedDates?.[k]);
        }
        for(const [k,v] of entries(s.weights)){
          const m=/^(.*)-w\d+(?:-d\d)?$/.exec(k);
          if(m&&s.completed?.[k]===true&&!arr(s.sets?.[k]).length)move(m[1],s.completedDates?.[k],positive(v));
        }
        for(const a of arr(s.archive))if(a)fromSets(a.id,a.sets,a.date);
      }
      for(const a of arr(p.sessions)){
        if(!a||!validDate(a.date)||a.date>today)continue;
        const distance=positive(a.distance)/(a.unit==="m"?1000:1);
        if(Object.hasOwn(sport,a.mode))add("distance:"+a.mode,sport[a.mode]+" · Distancia","Cardio","km",a.date,distance);
        if(typeof a.mode==="string"&&a.mode.trim())add("duration:"+a.mode,a.mode+" · Duración","Cardio","min",a.date,positive(a.minutes));
      }
    }
    return [...groups.values()].map(({days,...group})=>{
      const history=[...days].sort((a,b)=>a[0].localeCompare(b[0])).map(([date,value])=>({date,value}));
      let best=null,previous=null;
      for(const h of history)if(!best||h.value>best.value+1e-9){previous=best;best=h;}
      return {...group,history,best,previous,newToday:!!previous&&best.date===today};
    }).sort((a,b)=>b.best.date.localeCompare(a.best.date)||a.name.localeCompare(b.name,"es"));
  }
  // XP reconoce días registrados y medallas, no kilos, calorías ni ejercicio adicional.
  function experience(activeDays,medals){
    const days=Math.floor(positive(activeDays)),earned=Math.floor(positive(medals));
    const xp=days*20+earned*50,level=1+Math.floor(xp/200),progress=xp%200;
    return {xp,level,progress,next:200,remaining:200-progress};
  }
  function renderExperience(activeDays,medals){
    const x=experience(activeDays,medals);
    return '<section class="evo-xp"><div class="evo-xp-head"><div><small>Experiencia EVÓ</small><h3>Nivel '+x.level+'</h3></div><strong>'+fmt(x.xp)+' XP</strong></div><div class="evo-ach-track" role="progressbar" aria-label="Experiencia hacia el próximo nivel" aria-valuemin="0" aria-valuemax="200" aria-valuenow="'+x.progress+'"><i style="width:'+100*x.progress/x.next+'%"></i></div><p class="tiny subtle">'+x.remaining+' XP para el siguiente nivel</p><details><summary>Cómo se calcula</summary><p class="tiny subtle">20 XP por día con actividad registrada y 50 XP por medalla desbloqueada. Un día cuenta una sola vez. Los XP se recalculan si cambias el historial.</p></details></section>';
  }
  function renderRecords(program,strength,today){
    const all=records(program,strength,today);
    const unit=strength?.inputUnit==="kg"?"kg":"lb";
    const value=(r,v)=>fmt(r.unit==="lb"&&unit==="kg"?v/2.20462:v)+" "+(r.unit==="lb"?unit:r.unit);
    const card=r=>{
      const recent=r.history.slice(-12), max=Math.max(...recent.map(h=>h.value));
      return '<details class="evo-pr '+(r.newToday?"is-new":"")+'"><summary><div><b>'+esc(r.name)+'</b><small>'+esc(r.best.date)+(r.newToday?' · Nuevo récord':'')+'</small></div><strong>'+value(r,r.best.value)+'</strong></summary><div class="evo-pr-detail">'+(r.previous?'<p>Anterior: '+value(r,r.previous.value)+' <span class="evo-pr-delta">+'+fmt((r.best.value/r.previous.value-1)*100)+'%</span></p>':'<p>Primera marca registrada.</p>')+'<p class="tiny subtle">Últimas '+recent.length+' fechas con registro</p><div class="evo-pr-history">'+recent.map(h=>'<div><time datetime="'+h.date+'">'+h.date.slice(5)+'</time><div class="evo-pr-bar"><i style="width:'+Math.max(2,100*h.value/max)+'%"></i></div><b>'+value(r,h.value)+'</b></div>').join('')+'</div></div></details>';
    };
    const groups=["Fuerza","Cardio"].map(category=>{
      const items=all.filter(r=>r.category===category);
      return '<section class="evo-pr-group"><h4>'+category+' <small>'+items.length+'</small></h4>'+(items.length?items.map(card).join(""):'<p class="tiny subtle">Todavía no hay marcas con fecha en esta categoría.</p>')+'</section>';
    });
    return '<div class="evo-pr-heading"><h4>Mis récords</h4><span>'+all.length+' marcas</span></div>'+groups.join("")+'<p class="tiny subtle">Fuerza: mejor carga de una serie completada, no 1RM. Cardio: mejor distancia o duración de una actividad. Se muestra la mejor marca de cada fecha; solo se comparan registros con fecha y unidad conocidas. No es una indicación para entrenar más ni aumentar cargas.</p>';
  }
  g.EvoPerformance={records,experience,renderExperience,renderRecords};
})(typeof window==="undefined"?globalThis:window);
