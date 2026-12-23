/* EVÓ r158–r160 · Retos propios, acumulados históricos y premios persistentes.
   Guardados dentro de program, fuera de los datos por ciclo. */
(function(g){
  "use strict";
  const obj=x=>!!x&&typeof x==="object"&&!Array.isArray(x), entries=x=>Object.entries(x||{});
  const valid=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T00:00:00Z"))&&new Date(d+"T00:00:00Z").toISOString().slice(0,10)===d;
  const pos=n=>Number.isFinite(Number(n))&&Number(n)>0?Number(n):0;
  const fmt=n=>Number(n).toLocaleString("es-CR",{maximumFractionDigits:2});
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const metrics={run:["Running","km"],swim:["Natación","km"],hike:["Hiking / Rucking","km"],cardioHours:["Cardio acumulado","h"],cardioSessions:["Actividades de cardio","sesiones"],activeDays:["Días activos","días"],strengthDays:["Días de fuerza","días"],judo:["Judo","sesiones"],reps:["Repeticiones de retos","reps"],pullups:["Pull-ups de retos","reps"],manual:["Actividad propia",""]};
  const metricOk=k=>Object.hasOwn(metrics,k);
  const idOk=x=>typeof x==="string"&&/^m[0-9a-z-]{8,80}$/.test(x);
  const keyOk=x=>typeof x==="string"&&/^a[0-9a-z-]{8,80}$/.test(x);
  const rewardId=x=>typeof x==="string"&&/^(?:badge-[A-Za-z]+-\d+|challenge-m[0-9a-z-]{8,80})$/.test(x);
  const str=(x,max)=>typeof x==="string"&&x.trim().length>0&&x.length<=max;
  const amount=n=>typeof n==="number"&&Number.isFinite(n)&&n>0&&n<=10000000;
  const fresh=prefix=>prefix+(g.crypto?.randomUUID?.()||Date.now().toString(36)+"-"+Math.random().toString(36).slice(2));
  function validate(program){
    if(program.evoChallenges!==undefined){
      if(!obj(program.evoChallenges)||Object.keys(program.evoChallenges).length>1000)throw Error("Retos personales inválidos");
      for(const [id,c] of entries(program.evoChallenges)){
        if(!idOk(id)||!obj(c)||c.id!==id||!str(c.name,80)||!metricOk(c.metric)||!amount(c.target)||!valid(c.start)||!(c.end===""||(valid(c.end)&&c.end>=c.start))||typeof c.archived!=="boolean"||!str(c.unit,24)||!obj(c.logs)||Object.keys(c.logs).length>10000)throw Error("Reto personal inválido");
        if(c.metric!=="manual"&&(c.unit!==metrics[c.metric][1]||Object.keys(c.logs).length))throw Error("Unidad de reto inválida");
        for(const [key,l] of entries(c.logs))if(!keyOk(key)||!obj(l)||l.id!==key||!valid(l.date)||l.date<c.start||(c.end&&l.date>c.end)||!amount(l.value))throw Error("Registro de reto inválido");
      }
    }
    if(program.evoAwards!==undefined){
      if(!obj(program.evoAwards)||Object.keys(program.evoAwards).length>1100)throw Error("Historial de logros inválido");
      for(const [id,a] of entries(program.evoAwards))if(!rewardId(id)||!obj(a)||a.id!==id||!str(a.name,80)||!valid(a.date)||!["badge","challenge"].includes(a.type)||id.startsWith("badge-")!==(a.type==="badge"))throw Error("Logro inválido");
    }
    return program;
  }
  function totals(days,start="",end="9999-12-31"){
    const out={run:0,swim:0,hike:0,cardioHours:0,cardioSessions:0,activeDays:0,strengthDays:0,judo:0,reps:0,pullups:0};
    for(const [date,d] of days){
      if(date<start||date>end)continue;
      if(d.strength.size||d.cardio.length||d.reps.length)out.activeDays++;
      if(d.strength.size)out.strengthDays++;
      for(const a of d.cardio){out.cardioSessions++;out.cardioHours+=a.minutes/60;
        if(a.name==="Correr")out.run+=a.distance;
        if(a.name==="Nadar")out.swim+=a.distance;
        if(a.name==="Hiking"||a.name==="Rucking")out.hike+=a.distance;
        if(a.name==="Judo")out.judo++;
      }
      for(const a of d.reps){out.reps+=a.value;if(a.name==="Pull-ups")out.pullups+=a.value;}
    }
    return out;
  }
  function progress(c,days,today){
    if(c.start>today)return 0;
    const end=c.end&&c.end<today?c.end:today;
    if(c.metric==="manual")return entries(c.logs).reduce((n,[,l])=>n+(l.date>=c.start&&l.date<=end?l.value:0),0);
    return totals(days,c.start,end)[c.metric]||0;
  }
  function create(input,id=fresh("m")){
    const c={id,name:String(input.name||"").trim(),metric:String(input.metric||""),target:Number(input.target),start:String(input.start||""),end:String(input.end||""),unit:input.metric==="manual"?String(input.unit||"").trim():metrics[input.metric]?.[1],archived:false,logs:{}};
    validate({evoChallenges:{[id]:c}});return c;
  }
  function addLog(c,input,today,id=fresh("a")){
    if(c.metric!=="manual"||c.archived||!valid(input.date)||input.date>today)throw Error("Fecha o reto no válido");
    const next={...c,logs:{...c.logs,[id]:{id,date:input.date,value:Number(input.value)}}};
    validate({evoChallenges:{[c.id]:next}});return next;
  }
  function candidates(program,strength,today){
    const days=g.EvoActivityCalendar.collect(program,strength,today),out={};
    const t=g.EvoAchievements.summarize(program,strength,today).totals;
    for(const [name,k,target] of g.EvoAchievements.badges){
      const id="badge-"+k+"-"+target;
      if(t[k]+1e-9>=target)out[id]={id,name,date:today,type:"badge"};
    }
    for(const [id,c] of entries(program.evoChallenges))if(!c.archived&&progress(c,days,today)+1e-9>=c.target){
      const key="challenge-"+id;out[key]={id:key,name:c.name,date:today,type:"challenge"};
    }
    return out;
  }
  function newAwards(program,strength,today){
    const before=program.evoAwards||{},next={...before};let changed=false;
    for(const [id,a] of entries(candidates(program,strength,today)))if(!Object.hasOwn(before,id)){next[id]=a;changed=true;}
    return changed?next:null;
  }
  // Los premios tienen identidad estable; cuando ambos dispositivos los descubren,
  // conservamos la primera fecha registrada. No se borran al corregir un registro.
  function mergeAwards(a,b){
    const next={...(a||{})};
    for(const [id,x] of entries(b))if(!Object.hasOwn(next,id)||x.date<next[id].date)next[id]=x;
    return next;
  }
  function render(program,strength,today){
    const days=g.EvoActivityCalendar.collect(program,strength,today),t=totals(days);
    const cards=entries(program.evoChallenges).map(([,c])=>{
      const current=progress(c,days,today),award=program.evoAwards?.["challenge-"+c.id],done=!!award||current+1e-9>=c.target;
      const status=c.archived?"Archivado":done?"Completado":c.start>today?"Próximo":c.end&&c.end<today?"Finalizado":"En curso";
      const pct=Math.min(100,100*current/c.target);
      const logRows=entries(c.logs).sort((a,b)=>b[1].date.localeCompare(a[1].date)).map(([id,l])=>'<li><span>'+esc(l.date)+' · '+fmt(l.value)+' '+esc(c.unit)+'</span>'+(c.archived?'':'<button type="button" data-evo-mission="remove-log" data-mission-id="'+c.id+'" data-log-id="'+id+'">Quitar</button>')+'</li>').join("");
      return '<article class="evo-mission-item"><div class="evo-mission-head"><div><h4>'+esc(c.name)+'</h4><small>'+esc(metrics[c.metric][0])+' · '+esc(c.start)+(c.end?' → '+esc(c.end):' · Sin fecha límite')+'</small></div><span class="evo-mission-state '+(done?'is-earned':'')+'">'+status+'</span></div><strong>'+fmt(current)+' / '+fmt(c.target)+' '+esc(c.unit)+'</strong><div class="evo-ach-track" role="progressbar" aria-label="Avance de '+esc(c.name)+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(pct)+'"><i style="width:'+pct+'%"></i></div>'+
      (award?'<p class="tiny subtle">Medalla conservada · registrada el '+esc(award.date)+'</p>':'')+
      (c.metric==="manual"&&!c.archived?'<form class="evo-mission-log" data-evo-mission-log="'+c.id+'"><label>Fecha<input name="date" type="date" min="'+c.start+'" max="'+(c.end&&c.end<today?c.end:today)+'" value="'+(c.end&&c.end<today?c.end:today)+'" required></label><label>Cantidad<input name="value" type="number" min="0.01" max="10000000" step="any" required></label><button type="submit" '+(c.start>today?'disabled':'')+'>Registrar</button></form>':'')+
      (logRows?'<details><summary>Registros manuales</summary><ul class="evo-mission-logs">'+logRows+'</ul></details>':'')+
      '<button type="button" data-evo-mission="archive" data-mission-id="'+c.id+'">'+(c.archived?'Reactivar':'Archivar')+'</button></article>';
    });
    const active=cards.filter((_,i)=>!Object.values(program.evoChallenges||{})[i].archived);
    const archived=cards.filter((_,i)=>Object.values(program.evoChallenges||{})[i].archived);
    return '<article class="evo-mission"><h3>Mis retos personales</h3><p class="tiny subtle">Independientes del ciclo de entrenamiento. Los retos automáticos aprovechan tus registros existentes.</p><div class="evo-mission-totals">'+[["Días activos",t.activeDays],["Sesiones de cardio",t.cardioSessions],["Horas de cardio",t.cardioHours],["Km running",t.run],["Km natación",t.swim],["Km hiking / rucking",t.hike]].map(([n,v])=>'<div><strong>'+fmt(v)+'</strong><small>'+n+'</small></div>').join("")+'</div><details class="evo-mission-create"><summary>＋ Crear reto personal</summary><form id="evoMissionForm" class="evo-mission-fields"><label>Nombre<input name="name" maxlength="80" required placeholder="Mi próximo reto"></label><label>Actividad<select name="metric" required>'+entries(metrics).map(([k,[n,u]])=>'<option value="'+k+'">'+esc(n)+(u?' ('+esc(u)+')':' · manual')+'</option>').join("")+'</select></label><label>Meta total<input name="target" type="number" step="any" min="0.01" max="10000000" required></label><label>Unidad propia (solo actividad manual)<input name="unit" maxlength="24" placeholder="p. ej. visitas"></label><label>Inicio<input name="start" type="date" value="'+today+'" required></label><label>Fecha límite (opcional)<input name="end" type="date"></label><button type="submit" class="primary">Crear reto</button></form></details></article>'+
      (active.join("")||'<article><p class="tiny subtle">Todavía no tienes retos personales.</p></article>')+
      (archived.length?'<details class="evo-mission-archived"><summary>Retos archivados ('+archived.length+')</summary>'+archived.join("")+'</details>':'');
  }
  function history(program){
    const awards=entries(program.evoAwards).map(([,a])=>a).sort((a,b)=>b.date.localeCompare(a.date)||a.name.localeCompare(b.name,"es"));
    return '<section class="evo-awards"><h4>Historial de logros <small>'+awards.length+'</small></h4>'+
      (awards.length?'<ul>'+awards.map(a=>'<li><span aria-hidden="true">★</span><div><b>'+esc(a.name)+'</b><small>'+(a.type==="challenge"?"Reto personal":"Medalla")+' · registrado el '+esc(a.date)+'</small></div></li>').join("")+'</ul>':'<p class="tiny subtle">Todavía no tienes logros guardados.</p>')+'<p class="tiny subtle">Los reconocimientos guardados se conservan al cerrar ciclos y corregir registros. La fecha es la de reconocimiento en EVÓ, no necesariamente la fecha en que completaste la meta.</p></section>';
  }
  g.EvoMissions={metrics,validate,totals,progress,create,addLog,newAwards,mergeAwards,render,history};
})(typeof window==="undefined"?globalThis:window);
