/* EVÓ r154 · Logros calculados desde registros reales (incluye ciclos archivados).
   Sin escrituras ni cambios en el esquema de datos. */
(function (g) {
  "use strict";
  const entries = value => Object.entries(value || {});
  const list = value => Array.isArray(value) ? value : [];
  const positive = value => Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : 0;
  const day = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value + "T00:00:00Z")) && new Date(value + "T00:00:00Z").toISOString().slice(0,10) === value;
  const dayMs = 86400000;
  const iso = n => new Date(n).toISOString().slice(0, 10);
  const weekOf = date => { const n = Date.parse(date + "T00:00:00Z"); return n - ((new Date(n).getUTCDay()+6)%7)*dayMs; };
  const fmt = n => n.toLocaleString("es-CR", {maximumFractionDigits: 2});
  const escape = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function summarize(program = {}, strength = {}, today = iso(Date.now())) {
    const days = new Set(), dates = new Set(), sessions = new Set(), reps = new Set();
    const totals = {days:0, weeks:0, run:0, swim:0, hike:0, cardio:0, reps:0, pullups:0, judo:0, strengthDays:0};
    const records = {run:0, swim:0, hike:0, cardio:0};
    const sport = {"Correr":"run", "Nadar":"swim", "Hiking":"hike", "Rucking":"hike"};
    const valid = d => day(d) && d <= today;
    const addStrength = d => { if(valid(d)){days.add(d);dates.add(d);} };
    const sources = [...list(program.cycles).map(c=>({p:c?.program||{},s:c?.strength||{}})),{p:program,s:strength}];
    for (const {p,s} of sources) {
      for(const a of list(p.sessions)){
        if(!a || !valid(a.date)) continue;
        const distance = positive(a.distance)/(a.unit==="m"?1000:1), minutes=positive(a.minutes);
        if(!distance && !minutes) continue;
        const key = a.id ? "id:"+a.id : JSON.stringify([a.date,a.mode,distance,minutes]);
        if(sessions.has(key)) continue;
        sessions.add(key); days.add(a.date); totals.cardio+=minutes; records.cardio=Math.max(records.cardio,minutes);
        const k=sport[a.mode];
        if(k){totals[k]+=distance;records[k]=Math.max(records[k],distance);}
        if(a.mode==="Judo") totals.judo++;
      }
      for(const [,c] of entries(p.challenges)) for(const a of list(c?.logs)){
        if(!a || !valid(a.date) || !positive(a.reps)) continue;
        const key=JSON.stringify([a.date,a.id || [a.goal,a.reps]]);
        if(reps.has(key)) continue;
        reps.add(key);days.add(a.date);totals.reps+=positive(a.reps);
        if(a.goal==="pullups") totals.pullups+=positive(a.reps);
      }
      for(const [k,done] of entries(s.completed)) if(done) addStrength(s.completedDates?.[k]);
      for(const [,sets] of entries(s.sets)) for(const z of list(sets)) if(z?.done) addStrength(z.d);
      for(const a of list(s.archive)) if(list(a?.sets).some(z=>z?.done)){
        addStrength(a.date);for(const z of a.sets) if(z?.done) addStrength(z.d);
      }
    }
    totals.days=days.size; totals.strengthDays=dates.size;
    const weeks=[...new Set([...days].map(weekOf))].sort((a,b)=>a-b);
    totals.weeks=weeks.length;
    let run=0, longest=0, prev=null;
    for(const w of weeks){run=prev!==null&&w-prev===7*dayMs?run+1:1;longest=Math.max(longest,run);prev=w;}
    const currentWeek=weekOf(today);
    const streak=prev===currentWeek||prev===currentWeek-7*dayMs?run:0;
    return {totals,records,streak,longest};
  }
  const badges = [
    ["Primer registro","days",1,"días","✦"],["10 días activos","days",10,"días","◆"],["30 días activos","days",30,"días","★"],
    ["Constancia","weeks",4,"semanas activas","◷"],["Fuerza constante","strengthDays",10,"días de fuerza","●"],["Tatami","judo",10,"actividades de judo","◈"],
    ["Running 5K","run",5,"km acumulados","➚"],["Running 50K","run",50,"km acumulados","➚"],["Natación 5K","swim",5,"km acumulados","≈"],
    ["Explorador","hike",40,"km acumulados","▲"],["1.000 repeticiones","reps",1000,"reps de retos","✚"],["200 pull-ups","pullups",200,"pull-ups de retos","↑"],
    ["Cardio 3 horas","cardio",180,"min de actividad","◴"]
  ];
  function render(program,strength,today) {
    const {totals,records,streak,longest}=summarize(program,strength,today);
    const medals=badges.map(([label,k,target,unit,icon])=>({label,target,unit,icon,value:totals[k],award:program.evoAwards?.['badge-'+k+'-'+target],done:!!program.evoAwards?.['badge-'+k+'-'+target]||totals[k]+1e-9>=target}));
    const count=medals.filter(m=>m.done).length;
    return '<article class="evo-ach"><div class="evo-ach-head"><div><h3>Mis logros</h3><p class="tiny subtle">Tu actividad, ciclo tras ciclo.</p></div><strong>'+count+' / '+medals.length+'</strong></div>'+
      '<div class="evo-ach-track" role="progressbar" aria-label="Medallas desbloqueadas" aria-valuemin="0" aria-valuemax="'+medals.length+'" aria-valuenow="'+count+'"><i style="width:'+(100*count/medals.length)+'%"></i></div>'+
      (g.EvoPerformance?g.EvoPerformance.renderExperience(totals.days,count):'')+
      '<div class="evo-ach-stats"><div><strong>'+totals.days+'</strong><small>Días activos</small></div><div><strong>'+streak+'</strong><small>Semanas seguidas</small></div><div><strong>'+longest+'</strong><small>Mejor racha semanal</small></div></div>'+
      '<p class="tiny subtle">Una semana cuenta con al menos un día de actividad. Los días de descanso no cortan la racha.</p>'+
      '<h4>Colección de medallas</h4><div class="evo-ach-grid">'+medals.map(m=>'<details class="evo-ach-medal '+(m.done?'is-earned':'')+'"><summary><span class="evo-ach-icon" aria-hidden="true">'+m.icon+'</span><b>'+escape(m.label)+'</b><small>'+(m.done?'Desbloqueada':fmt(Math.min(m.target,m.value))+' / '+fmt(m.target))+'</small></summary><div><p>'+fmt(m.value)+' / '+fmt(m.target)+' '+escape(m.unit)+(m.award?' · Reconocimiento registrado el '+escape(m.award.date):'')+'</p><div class="evo-ach-track"><i style="width:'+Math.min(100,100*m.value/m.target)+'%"></i></div></div></details>').join('')+'</div>'+
      (g.EvoPerformance?g.EvoPerformance.renderRecords(program,strength,today):'')+
      (g.EvoMissions?g.EvoMissions.history(program):'')+
      '<p class="tiny subtle">Los récords se recalculan si corriges o eliminas registros. Las distancias de récord corresponden a una sola salida.</p></article>';
  }
  g.EvoAchievements={summarize,render,badges};
})(typeof window==="undefined"?globalThis:window);
