/* EVÓ r157 · Calendario de actividad. Vista de solo lectura, incluye ciclos archivados. */
(function(g){
  "use strict";
  const ms=86400000, list=x=>Array.isArray(x)?x:[], entries=x=>Object.entries(x||{});
  const valid=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T00:00:00Z"))&&new Date(d+"T00:00:00Z").toISOString().slice(0,10)===d;
  const iso=n=>new Date(n).toISOString().slice(0,10), time=d=>Date.parse(d+"T00:00:00Z");
  const positive=n=>Number.isFinite(Number(n))&&Number(n)>0?Number(n):0;
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const fmt=n=>Number(n).toLocaleString("es-CR",{maximumFractionDigits:2});
  const localized=(day,options)=>new Intl.DateTimeFormat("es-CR",{timeZone:"UTC",...options}).format(new Date(time(day)));
  const types=[["strength","Fuerza"],["cardio","Cardio"],["reps","Retos"]];
  const goalNames={pushups:"Push-ups",abs:"Abdominales",pullups:"Pull-ups",squats:"Sentadillas"};
  function collect(program={},strength={},today,catalog=[...list(g.EXERCISES),...list(g.EvoCatalog)]){
    const days=new Map(), sessions=new Set(), logs=new Set();
    const names=new Map(catalog.filter(x=>x?.id&&x.name).map(x=>[x.id,x.name]));
    const accept=d=>valid(d)&&d<=today;
    const get=d=>{if(!days.has(d))days.set(d,{strength:new Map(),cardio:[],reps:[]});return days.get(d);};
    const addStrength=(id,date)=>{
      if(!accept(date)||!id)return;
      const k=String(id).replace(/^custom-\d+-/,"");
      get(date).strength.set(k,names.get(k)||"Ejercicio registrado");
    };
    const sources=[...list(program.cycles).map(c=>({p:c?.program||{},s:c?.strength||{}})),{p:program,s:strength}];
    for(const {p,s} of sources){
      for(const a of list(p.sessions)){
        if(!a||!accept(a.date))continue;
        const distance=positive(a.distance)/(a.unit==="m"?1000:1),minutes=positive(a.minutes);
        if(!minutes&&!distance)continue;
        const id=a.id?String(a.id):JSON.stringify([a.date,a.mode,distance,minutes]);
        if(sessions.has(id))continue;sessions.add(id);
        get(a.date).cardio.push({name:String(a.mode||"Actividad"),minutes,distance});
      }
      for(const [,row] of entries(p.challenges))for(const a of list(row?.logs)){
        if(!a||!accept(a.date)||!positive(a.reps))continue;
        const id=JSON.stringify([a.date,a.id||[a.goal,a.reps]]);
        if(logs.has(id))continue;logs.add(id);
        get(a.date).reps.push({name:goalNames[a.goal]||"Reto",value:positive(a.reps)});
      }
      for(const [key,sets] of entries(s.sets)){
        const m=/^(.*)-w\d+(?:-d\d)?$/.exec(key);if(!m)continue;
        for(const z of list(sets))if(z?.done)addStrength(m[1],valid(z.d)?z.d:s.completedDates?.[key]);
      }
      for(const [key,done] of entries(s.completed)){
        const m=/^(.*)-w\d+(?:-d\d)?$/.exec(key);
        if(m&&done===true&&!list(s.sets?.[key]).length)addStrength(m[1],s.completedDates?.[key]);
      }
      for(const a of list(s.archive))if(a)for(const z of list(a.sets))if(z?.done)addStrength(a.id,valid(z.d)?z.d:a.date);
    }
    return days;
  }
  function monthInfo(month){
    if(typeof month!=="string"||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||!valid(month+"-01"))return null;
    const first=time(month+"-01"),d=new Date(first),offset=(d.getUTCDay()+6)%7;
    d.setUTCMonth(d.getUTCMonth()+1);
    const count=Math.round((+d-first)/ms);
    return {first,offset,count,dates:Array.from({length:count},(_,i)=>iso(first+i*ms))};
  }
  function shiftMonth(month,by){
    const info=monthInfo(month);if(!info)return month;
    const d=new Date(info.first);d.setUTCMonth(d.getUTCMonth()+by);return iso(+d).slice(0,7);
  }
  const has=(data,k)=>!!data&&(k==="strength"?data.strength.size:data[k].length)>0;
  function monthStats(days,month){
    const info=monthInfo(month),out={active:0,strength:0,cardio:0,reps:0,minutes:0};
    for(const date of info?.dates||[]){
      const d=days.get(date);if(!d)continue;
      if(types.some(([k])=>has(d,k)))out.active++;
      for(const [k] of types)if(has(d,k))out[k]++;
      out.minutes+=d.cardio.reduce((n,s)=>n+s.minutes,0);
    }
    return out;
  }
  const view={month:null,selected:null,filter:"all"};
  function normalizeView(today){
    if(!monthInfo(view.month)||view.month>today.slice(0,7)){view.month=today.slice(0,7);view.selected=today;}
    if(!valid(view.selected)||!view.selected.startsWith(view.month)||view.selected>today)view.selected=view.month==today.slice(0,7)?today:view.month+"-01";
  }
  function action(kind,value,today){
    normalizeView(today);
    if(kind==="month"){
      if(!["-1","1"].includes(String(value)))return false;
      const next=shiftMonth(view.month,Number(value));
      if(next>today.slice(0,7)||next<"1900-01")return false;
      view.month=next;view.selected=next===today.slice(0,7)?today:next+"-01";
    }else if(kind==="day"){
      if(!valid(value)||value>today||!value.startsWith(view.month))return false;view.selected=value;
    }else if(kind==="filter"){
      if(!["all",...types.map(([k])=>k)].includes(value))return false;view.filter=value;
    }else if(kind==="today"){view.month=today.slice(0,7);view.selected=today;}
    else return false;
    return true;
  }
  const dots=(d,filter)=>types.filter(([k])=>(filter==="all"||filter===k)&&has(d,k)).map(([k])=>'<i class="evo-cal-dot '+k+'" aria-hidden="true"></i>').join("");
  function render(program,strength,today){
    normalizeView(today);
    const days=collect(program,strength,today), info=monthInfo(view.month), stat=monthStats(days,view.month), selected=days.get(view.selected);
    const monthLabel=localized(view.month+"-01",{month:"long",year:"numeric"});
    const grid=Array.from({length:info.offset},()=>'<span class="evo-cal-spacer" aria-hidden="true"></span>').join("")+info.dates.map(date=>{
      const d=days.get(date),seen=types.filter(([k])=>(view.filter==="all"||view.filter===k)&&has(d,k)).map(([,name])=>name);
      return '<button type="button" class="evo-cal-day '+(date===today?"is-today ":"")+(seen.length?"has-activity":"")+'" data-evo-cal="day" data-evo-val="'+date+'" aria-pressed="'+(date===view.selected)+'" aria-label="'+esc(localized(date,{day:"numeric",month:"long",year:"numeric"})+(seen.length?" · "+seen.join(", "):" · Sin actividad registrada"))+'" '+(date>today?"disabled":"")+'><span>'+Number(date.slice(-2))+'</span><span class="evo-cal-dots">'+dots(d,view.filter)+'</span></button>';
    }).join("");
    const detail=(k,label,rows)=>rows.length?'<section class="evo-cal-detail-section"><h4><i class="evo-cal-dot '+k+'"></i>'+label+'</h4><ul>'+rows.map(row=>'<li>'+row+'</li>').join("")+'</ul></section>':"";
    let details="";
    if(selected){
      if(view.filter==="all"||view.filter==="strength")details+=detail("strength","Fuerza",[...selected.strength.values()].sort().map(esc));
      if(view.filter==="all"||view.filter==="cardio")details+=detail("cardio","Cardio",selected.cardio.map(a=>esc(a.name)+(a.minutes?" · "+fmt(a.minutes)+" min":"")+(a.distance?" · "+fmt(a.distance)+" km":"")));
      if(view.filter==="all"||view.filter==="reps")details+=detail("reps","Retos",selected.reps.map(a=>esc(a.name)+" · "+fmt(a.value)+" reps"));
    }
    const canOpen=g.FitCalendar?.position?.(program.start,view.selected);
    return '<article class="evo-cal"><div class="evo-cal-header"><div><h3>Calendario de actividad</h3><p class="tiny subtle">Incluye tus ciclos anteriores.</p></div><button type="button" data-evo-cal="today">Hoy</button></div>'+
      '<div class="evo-cal-summary"><div><strong>'+stat.active+'</strong><small>Días activos</small></div><div><strong>'+stat.strength+'</strong><small>Días de fuerza</small></div><div><strong>'+stat.cardio+'</strong><small>Días de cardio</small></div><div><strong>'+fmt(stat.minutes)+'</strong><small>Minutos de cardio</small></div></div>'+
      '<div class="evo-cal-navigation"><button type="button" data-evo-cal="month" data-evo-val="-1" aria-label="Mes anterior" '+(view.month<="1900-01"?"disabled":"")+'>‹</button><strong aria-live="polite">'+esc(monthLabel)+'</strong><button type="button" data-evo-cal="month" data-evo-val="1" aria-label="Mes siguiente" '+(view.month>=today.slice(0,7)?"disabled":"")+'>›</button></div>'+
      '<div class="evo-cal-filters" role="group" aria-label="Filtrar actividades">'+[["all","Todas"],...types].map(([k,label])=>'<button type="button" data-evo-cal="filter" data-evo-val="'+k+'" aria-pressed="'+(view.filter===k)+'">'+(k==="all"?"":'<i class="evo-cal-dot '+k+'"></i>')+label+'</button>').join("")+'</div>'+
      '<div class="evo-cal-grid">'+["Lun","Mar","Mié","Jue","Vie","Sáb","Dom"].map(d=>'<span class="evo-cal-weekday">'+d+'</span>').join("")+grid+'</div>'+
      '<div class="evo-cal-detail"><h3>'+esc(localized(view.selected,{weekday:"long",day:"numeric",month:"long"}))+'</h3>'+(details||'<p class="tiny subtle">No hay actividades registradas'+(view.filter!=="all"?" de este tipo":"")+' para esta fecha.</p>')+(canOpen?'<button type="button" data-hist-open="'+view.selected+'">Abrir este día en Hoy →</button>':"")+'</div><p class="tiny subtle">Un día sin registro no significa necesariamente descanso. Los indicadores se calculan del historial disponible.</p></article>';
  }
  g.EvoActivityCalendar={collect,monthInfo,shiftMonth,monthStats,action,render};
})(typeof window==="undefined"?globalThis:window);
