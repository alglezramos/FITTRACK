(() => {
  const groups={
    'Cuerpo completo':[], 'Tren superior':['Pecho','Espalda','Hombros','Bíceps','Tríceps'],
    'Tren inferior':['Piernas','Glúteos'],'Empuje':['Pecho','Hombros','Tríceps'],
    'Tirón':['Espalda','Bíceps'],'Brazos':['Bíceps','Tríceps']
  };
  function pool(all,focus,gear,skip){
    const muscles=groups[focus]||[focus];
    return all.filter(e=>(!muscles.length||muscles.includes(e.muscle))&&gear.includes(e.equipment)&&!skip.includes(e.id));
  }
  function validate(plan,allowed,count){
    if(!plan||typeof plan.name!=='string'||!plan.name.trim()||plan.name.length>45||!Array.isArray(plan.items)||plan.items.length!==count) return false;
    const ids=new Set(allowed.map(x=>x.id));
    return plan.items.every(x=>x&&ids.delete(x.key)&&Number.isInteger(x.n)&&x.n>=1&&x.n<=6&&Number.isInteger(x.reps)&&x.reps>=1&&x.reps<=30);
  }
  function offline(available,settings){
    const {focus,goal,level,count}=settings;
    const sorted=available.map(x=>({...x,rank:Math.random()})).sort((a,b)=>a.rank-b.rank);
    const items=[];
    const buckets=new Map();
    for(const x of sorted){
      if(!buckets.has(x.muscle))buckets.set(x.muscle,[]);
      buckets.get(x.muscle).push(x);
    }
    const order=['Piernas','Pecho','Espalda','Glúteos','Hombros','Core','Bíceps','Tríceps'];
    while(items.length<count&&items.length<available.length){
      for(const muscle of order){
        const x=buckets.get(muscle)?.pop();
        if(x)items.push({key:x.id,n:level==='Inicial'?2:3,reps:goal==='Fuerza'?6:goal==='Resistencia muscular'?12:10});
        if(items.length===count)break;
      }
      if(!order.some(m=>buckets.get(m)?.length))break;
    }
    return {name:focus+' · '+goal,items};
  }
  async function generate(settings,available,signal){
    const token=await window.FitCloud?.token().catch(()=>null);
    if(!token)throw Error('Iniciá sesión desde Perfil → Respaldo y sincronización para usar IA o usá la opción por filtros.');
    const r=await fetch("https://ckfmysufhrtnzgnsxfdy.supabase.co/functions/v1/crear-rutina",{
      method:'POST',signal,headers:{Authorization:'Bearer '+token,apikey:'sb_publishable_hhXjCPMpNq6AEfCZcT-R4A_kuySNOlI','Content-Type':'application/json'},
      body:JSON.stringify({...settings,allowed:available.map(x=>x.id)})
    });
    const plan=await r.json().catch(()=>null);
    if(!r.ok)throw Error(plan?.error||'No se pudo generar la rutina. Volvé a intentarlo.');
    return plan;
  }
  function mount(dialog,items,preview){
    const el=id=>dialog.querySelector('#'+id),all=window.EvoCatalog;
    const opts=values=>[...new Set(values)].map(v=>`<option>${esc(v)}</option>`).join('');
    const form=el('gymAiForm');
    form.innerHTML=`<div class="ai-heading"><small>EVÓ · ENTRENAMIENTO</small><h3>Crear rutina con IA</h3>
      <p>Elegí qué querés entrenar. Podés cambiar los ejercicios y las series antes de guardar.</p></div>
      <div class="split">
      <label>Enfoque<select name="focus">${opts([...Object.keys(groups),...all.map(x=>x.muscle)])}</select></label>
      <label>Objetivo<select name="goal">${opts(['Ganar músculo','Fuerza','Resistencia muscular','Acondicionamiento'])}</select></label>
      <label>Nivel<select name="level">${opts(['Inicial','Intermedio','Avanzado'])}</select></label>
      <label>Ejercicios<input name="count" type="number" min="1" max="12" value="6" required inputmode="numeric"></label></div>
      <fieldset><legend>Equipo disponible</legend><div class="ai-gear">${[...new Set(all.map(x=>x.equipment))].map(v=>`<label><input type="checkbox" name="gear" value="${esc(v)}" checked>${esc(v)}</label>`).join('')}</div></fieldset>
      <details class="card"><summary id="aiAvoidTitle">Excluir ejercicios</summary><div class="ai-skip">${all.map(x=>`<label><input type="checkbox" name="skip" value="${x.id}">${esc(x.name)}</label>`).join('')}</div></details>
      <small id="aiAvailable"></small>
      <label>Pedido para la IA (opcional)<textarea name="prompt" maxlength="500" rows="3" placeholder="Tengo 45 minutos. Quiero priorizar espalda y bíceps, con 3 series de 10."></textarea></label>
      <p>La IA usa Claude y requiere sesión. Se envían tus opciones, el pedido y los ejercicios disponibles. Evitá datos médicos o personales. Puede consumir créditos de la API de EVÓ.</p>
      <div role="status" id="aiStatus"></div>
      <button class="cta" type="submit">Generar con IA</button>
      <button id="aiOffline" type="button">Crear gratis por filtros · sin IA</button>
      <p>La opción por filtros funciona sin conexión y omite el pedido escrito. Revisá la propuesta antes de entrenar.</p>`;
    const status=el('aiStatus');
    function selection(){
      const f=new FormData(form),skip=f.getAll('skip');
      const settings=Object.fromEntries(['focus','goal','level','prompt','count'].map(k=>[k,f.get(k)]));
      settings.count=Number(settings.count);
      const available=pool(all,settings.focus,f.getAll('gear'),skip);
      el('aiAvailable').textContent=available.length+' ejercicios disponibles';
      el('aiAvoidTitle').textContent='Excluir ejercicios · '+skip.length;
      return {available,settings};
    }
    let controller;
    function stop(){
      controller?.abort();controller=null;
      for(const e of form.elements)e.disabled=false;
      status.textContent='';
    }
    form.oninput=()=>{selection();status.textContent=''};
    async function create(useAI){
      if(controller||!form.reportValidity())return;
      const {available,settings}=selection();
      if(available.length<settings.count){status.textContent='Solo hay '+available.length+' ejercicios compatibles. Bajá la cantidad o ampliá los filtros.';return}
      if(items.length&&!confirm('¿Reemplazar los ejercicios del borrador? Tus rutinas guardadas se conservan.'))return;
      const current=controller=new AbortController();
      const timer=setTimeout(()=>current.abort(),45000);
      for(const e of form.elements)e.disabled=true;
      status.textContent='Preparando propuesta…';
      let message='';
      try{
        const plan=useAI?await generate(settings,available,current.signal):offline(available,settings);
        if(current!==controller||!dialog.open)return;
        if(!validate(plan,available,settings.count))throw Error('La propuesta no cumple con tus filtros. Intentá otra vez.');
        preview(plan,useAI);
      }catch(e){
        message=current.signal.aborted?'La solicitud tardó demasiado. Intentá de nuevo.':e instanceof TypeError?'Sin conexión con la IA. Podés usar los filtros.':e.message;
      }finally{
        clearTimeout(timer);
        if(controller===current){stop();status.textContent=message}
      }
    }
    form.onsubmit=e=>{e.preventDefault();create(true)};
    el('aiOffline').onclick=()=>create(false);
    selection();
    return stop;
  }
  window.EvoGymAI={pool,validate,offline,mount};
})();
