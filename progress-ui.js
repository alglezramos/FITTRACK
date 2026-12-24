/* r121: One progress explorer, touch/keyboard details and explicit empty states. */
window.createProgressExplorer = function ({getProgram,getStrength,week,today,weightOn,escape:esc,root,rerender,openDate,openTraining,challenges,weekReview,weightEditor}) {
  const M=FitProgressModel,C=FitCore;
  let metric='weight',period='month',balanceMode='daily',loadMode='load',exercise='',forecast=false,compare=false;
  let details=[], previousFocus=null;
  const f=n=>Number(n).toLocaleString('es-CR',{maximumFractionDigits:1});
  const short=d=>d.slice(8)+'/'+d.slice(5,7);
  const names={weight:'Peso',balance:'Balance',strength:'Fuerza',cardio:'Cardio',challenges:'Retos'};
  const colors={Judo:'#FFE066',Correr:'#54AAFF',Nadar:'#46D6E8',Caminar:'#A5B4FC',Hiking:'#BD8BFA',Rucking:'#FFB25B',Bicicleta:'#7DE2B0'};
  const unit=()=>window.fitLoad?.unit()||'lb', load=v=>window.fitLoad?.show(v)??v;
  const selectedDates=()=>M.days(C.datePlus(getProgram().start,(week()-1)*7),7);
  function dates() {
    const p=getProgram(),end=[today(),C.datePlus(p.start,week()*7-1)].sort()[0];
    const all=M.days(p.start,FitStore.weeks()*7).filter(d=>d<=end);
    return period==='month'?all.slice(-28):all;
  }
  function button(label,body,action='') {
    const i=details.push({label,body,action})-1;
    return `data-detail-index="${i}"`;
  }
  function dialog(label,body,action='') {
    let d=document.getElementById('progressDetail');
    if(!d){d=document.createElement('dialog');d.id='progressDetail';d.className='evo-sheet';document.body.append(d);d.addEventListener('close',()=>{if(previousFocus?.isConnected)previousFocus.focus();});}
    previousFocus=document.activeElement;
    d.innerHTML=`<form method="dialog"><button aria-label="Cerrar detalle">Cerrar ×</button></form><h2>${esc(label)}</h2>${body}${action}`;
    d.showModal();
  }
  const openButton=d=>d<=today()?`<button class="primary" data-explore-date="${d}">Ver registro del ${short(d)}</button>`:'';
  function line(rows,key,label,color,extra='') {
    const values=rows.flatMap(r=>[r[key],r.average,r.forecast]).filter(v=>v!=null);
    if(!values.length)return '<p class="explore-empty">Aún no hay datos en este periodo. Puedes registrar una fecha anterior desde Hoy.</p>';
    const lo=Math.floor((Math.min(...values)-.4)*2)/2, hi=Math.ceil((Math.max(...values)+.4)*2)/2;
    const width=Math.max(280,Math.min(900,(root.clientWidth||390)-32)),right=width-20;
    const x=i=>44+i*(right-44)/Math.max(1,rows.length-1),y=v=>192-(v-lo)/(hi-lo)*152;
    const path=(k)=>{let s='',pen=false;rows.forEach((r,i)=>{if(r[k]==null){pen=false;return;}s+=`${pen?'L':'M'}${x(i)} ${y(r[k])} `;pen=true;});return s;};
    const points=rows.map((r,i)=>r[key]==null?'':`<circle role="button" tabindex="0" aria-label="${short(r.date)}: ${f(r[key])} ${esc(label)}" ${button(short(r.date),`<p class="explore-value">${f(r[key])} ${esc(label)}</p>${r.average!=null?`<p>Promedio: ${f(r.average)} kg</p>`:''}`,openButton(r.date))} cx="${x(i)}" cy="${y(r[key])}" r="7" fill="${color}" stroke="transparent" stroke-width="20" style="cursor:pointer;pointer-events:all"/>`).join('');
    return `<svg class="explore-line" viewBox="0 0 ${width} 230" role="group" aria-label="${esc(label)}">${[0,1,2,3].map(i=>{const v=lo+(hi-lo)*i/3;return `<line x1="44" x2="${right}" y1="${y(v)}" y2="${y(v)}" stroke="#2c3342"/><text x="36" y="${y(v)+4}" text-anchor="end">${f(v)}</text>`;}).join('')}<path d="${path(key)}" fill="none" stroke="${color}" stroke-width="1.5" opacity=".35"/><path d="${path('average')}" fill="none" stroke="${color}" stroke-width="3"/><path d="${path('forecast')}" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="5 6"/>${points}<text x="44" y="220">${short(rows[0].date)}</text><text x="${right}" y="220" text-anchor="end">${short(rows.at(-1).date)}</text></svg>${extra}<p class="tiny subtle">Selecciona una fecha para ver el detalle.</p><div class="explore-points">${rows.filter(r=>r[key]!=null).map(r=>`<button ${button(short(r.date),`<p class="explore-value">${f(r[key])} ${esc(label)}</p>${r.average!=null?`<p>Promedio móvil: ${f(r.average)} kg · ${r.count} pesajes</p>`:''}${r.sets?`<ul>${r.sets.map(s=>`<li>${f(load(s.w))} ${unit()} × ${s.r}</li>`).join('')}</ul>`:''}`,openButton(r.date))}>${short(r.date)}<strong>${f(r[key])}</strong></button>`).join('')}</div>`;
  }
  function weightView() {
    const rows=M.weights(dates(),weightOn),known=rows.filter(r=>r.value!=null),last=known.at(-1),first=known[0];
    let projection='';
    if(forecast){
      const end=C.datePlus(getProgram().start,FitStore.weeks()*7-1),recent=M.weights(M.days(C.datePlus(rows.at(-1)?.date||today(),-13),14),weightOn).filter(r=>r.value!=null);
      if(recent.length>=3 && recent.at(-1).date>recent[0].date){
        const t0=Date.parse(recent[0].date),pts=recent.map(r=>[(Date.parse(r.date)-t0)/864e5,r.value]);
        const mx=pts.reduce((a,p)=>a+p[0],0)/pts.length,my=pts.reduce((a,p)=>a+p[1],0)/pts.length;
        const xx=pts.reduce((a,p)=>a+(p[0]-mx)**2,0), slope=pts.reduce((a,p)=>a+(p[0]-mx)*(p[1]-my),0)/xx;
        const anchor=recent.at(-1),left=Math.max(0,(Date.parse(end)-Date.parse(anchor.date))/864e5);
        const capped=Math.max(-1.5/7,Math.min(1.5/7,slope)),estimate=anchor.value+capped*left;
        while(rows.length && rows.at(-1).date<end) rows.push({date:C.datePlus(rows.at(-1).date,1),value:null,average:null});
        rows.forEach(r=>{if(r.date>=anchor.date)r.forecast=anchor.value+capped*((Date.parse(r.date)-Date.parse(anchor.date))/864e5);});
        projection=`<div class="explore-forecast">Escenario al ${short(end)}: <b>≈ ${f(estimate)} kg</b><p class="tiny">Tendencia de tus últimos 14 días, limitada a ±1,5 kg/semana. Es una extrapolación, no una predicción. No utiliza Whoop.</p></div>`;
      }else projection='<p class="explore-empty">Para estimar la tendencia hacen falta al menos 3 pesajes en fechas distintas durante los últimos 14 días.</p>';
    }
    return `<div class="explore-head"><div><span>Última pesada del periodo</span><h2>${last?f(last.value)+' <small>kg</small>':'Sin pesadas'}</h2><p>${known.length>1?`${f(last.value-first.value)} kg desde ${short(first.date)}`:'Registra tu peso para ver la evolución.'}</p></div><button data-explore-forecast aria-pressed="${forecast}">Ver proyección</button></div>${line(rows,'value','kg','#FFE600')}<p class="tiny subtle">Puntos: pesadas reales · Línea amarilla: promedio de 7 días (mínimo 2 pesajes). Los días sin datos no se inventan.</p>${projection}<details class="explore-weight-editor"><summary>Registrar peso y cintura de esta semana</summary>${weightEditor()}</details>`;
  }
  function energyView() {
    const p=getProgram(),weeks=FitStore.weeks(),daily=balanceMode==='daily';
    const rows=daily?M.energy(p,selectedDates(),today()):Array.from({length:weeks},(_,i)=>{
      const ds=M.energy(p,M.days(C.datePlus(p.start,i*7),7),today()),known=ds.filter(d=>d.confirmed!=null);
      return {date:ds[0].date,value:known.length?known.reduce((n,r)=>n+r.confirmed,0):null,confirmed:known.length===7?0:null,count:known.length,week:i+1,ds};
    });
    const goal=C.NEEDED*(daily?1:7),max=Math.max(goal,...rows.map(r=>Math.abs(r.value||0)),1);
    const net=rows.filter(r=>r.value!=null && (!daily||r.confirmed!=null)).reduce((n,r)=>n+r.value,0);
    return `<div class="explore-head"><div><span>Balance confirmado ${daily?'de la semana':'del programa'}</span><h2>${rows.some(r=>r.value!=null&&(!daily||r.confirmed!=null))?f(Math.abs(net))+' <small>kcal '+(net<0?'de exceso':'de déficit')+'</small>':'Pendiente'}</h2></div></div><div class="explore-controls">${['daily','weekly'].map(k=>`<button data-explore-balance="${k}" aria-pressed="${k===balanceMode}">${k==='daily'?'Días':'Semanas'}</button>`).join('')}</div><div class="explore-columns energy-columns" style="--goal:${goal/max*100}%"><div class="energy-target" style="top:${45-goal/max*40}%">Meta ${f(goal)} kcal</div>${rows.map(r=>{
      const title=daily?short(r.date):'Semana '+r.week,missing=r.value==null,provisional=!missing&&r.confirmed==null;
      const body=daily?`<p>Consumo: ${r.intake==null?'Sin datos':f(r.intake)+' kcal'}</p><p>Whoop: ${r.whoop==null?'Sin datos':f(r.whoop)+' kcal'}</p><p>${missing?'Sin balance':f(Math.abs(r.value))+' kcal de '+(r.value<0?'exceso':'déficit')}</p><p>${missing?'Faltan datos':provisional?'Provisional · falta cerrar el día':'Día completo'}</p>`:`<p>${r.count}/7 días cerrados · ${missing?'Sin balance confirmado':f(Math.abs(r.value))+' kcal de '+(r.value<0?'exceso':'déficit')}</p>${r.ds.map(d=>`<p>${short(d.date)} · ${d.confirmed==null?'Sin balance confirmado':f(d.confirmed)+' kcal'} ${openButton(d.date)}</p>`).join('')}`;
      return `<button class="explore-column ${provisional?'is-provisional':''}" ${button(title,body,daily?openButton(r.date):'')} aria-label="${esc(title)}: ${missing?'sin datos':f(r.value)+' kcal'}"><span class="energy-plot"><i style="height:${Math.abs(r.value||0)/max*40}%;${(r.value||0)>=0?'bottom:55%':'top:45%'};background:${r.value<0?'#FF8533':'#34D399'}"></i><b>${missing?'—':f(r.value)}</b></span><span>${daily?short(r.date):'S'+r.week}</span>${provisional?'<small>Parcial</small>':''}</button>`;
    }).join('')}</div><p class="tiny subtle">Verde: déficit · Naranja: exceso · Rayado: provisional. Las semanas suman solo días cerrados. Toca una columna para abrir los registros.</p>`;
  }
  function strengthView() {
    const base=EXERCISES.filter(e=>!e.unit&&!e.goal),added=[1,2,3].flatMap(r=>routineEx(r)).filter((e,i,l)=>!e.unit&&!base.some(b=>b.id===e.id)&&l.findIndex(x=>x.id===e.id)===i);
    const exercises=base.concat(added,planNumbers().flatMap(r=>customRoutine(r).filter(x=>!x.unit).map(x=>({...x,name:planName(r)+" · "+x.name})))); if(!exercises.some(e=>e.id===exercise))exercise=exercises[0]?.id||'';
    const range=new Set(dates()),rows=M.sessions(getStrength(),exercise).filter(r=>range.has(r.date)).map(r=>({...r,value:load(r[loadMode])}));
    return `<label>Ejercicio<select id="exploreExercise">${exercises.map(e=>`<option value="${esc(e.id)}" ${e.id===exercise?'selected':''}>${esc(e.name)}</option>`).join('')}</select></label><div class="explore-controls">${['load','volume'].map(k=>`<button data-explore-load="${k}" aria-pressed="${loadMode===k}">${k==='load'?'Carga máxima':'Volumen'}</button>`).join('')}</div><div class="explore-head"><div><span>Última sesión registrada</span><h2>${rows.length?f(rows.at(-1).value):'—'} <small>${unit()}${loadMode==='volume'?' × reps':''}</small></h2><p>${rows.length>1?f(rows.at(-1).value-rows.at(-2).value)+' vs. sesión anterior':'Completa dos sesiones para comparar.'}</p></div></div>${line(rows,'value',unit()+(loadMode==='volume'?' × reps':''),'#FF8533')}<details><summary>Cómo se calcula</summary><p>Solo series completadas. Carga = mayor peso de la sesión. Volumen = suma de peso × repeticiones. Las sesiones archivadas también cuentan.</p></details>`;
  }
  function cardioView() {
    const p=getProgram(),goal=C.goals().cardioMin||180;
    const rows=Array.from({length:FitStore.weeks()},(_,i)=>({...M.cardio(p,M.days(C.datePlus(p.start,i*7),7)),week:i+1}));
    const max=Math.max(goal,...rows.map(r=>r.minutes)),current=rows[week()-1];
    return `<div class="explore-head"><div><span>Semana ${week()} · cardio</span><h2>${f(current.minutes)} <small>/ ${goal} min</small></h2><p>${Math.max(0,goal-current.minutes)} min restantes</p></div><button data-explore-register="cardio">Registrar actividad</button></div><div class="explore-columns cardio-columns"><div class="cardio-target" style="bottom:${28+goal/max*170}px">Meta ${f(goal/60)} h</div>${rows.map(r=>`<button class="explore-column" ${button('Semana '+r.week,`<p>Cardio: ${f(r.minutes)} min</p>${r.entries.length?r.entries.map(s=>`<p>${esc(s.mode)} · ${f(Number(s.minutes)||0)} min · ${short(s.date)} ${openButton(s.date)}</p>`).join(''):'<p>Sin actividades registradas.</p>'}`)}><span class="cardio-stack" style="height:${r.minutes/max*170}px">${Object.entries(r.by).map(([m,n])=>`<i style="height:${n/(r.minutes||1)*100}%;background:${colors[m]||'#54AAFF'}"></i>`).join('')}</span><b>${f(r.minutes)}′</b><span>S${r.week}</span></button>`).join('')}</div><div class="explore-legend">${Object.entries(colors).map(([m,c])=>`<span style="--legend:${c}">${m}</span>`).join('')}</div><p class="tiny subtle">Toca una semana para ver sus actividades. Los días sin duración no aportan minutos.</p>`;
  }
  function challengesView() {
    return `<h2>Retos del programa</h2><p class="subtle">Acumulados durante ${FitStore.weeks()} semanas.</p><div class="explore-challenges">${challenges.planProgress().map(r=>`<button ${button(r.name,`<p class="explore-value">${f(r.completed)} / ${f(r.target)} ${esc(r.unit)}</p><p>Restan ${f(Math.max(0,r.target-r.completed))} ${esc(r.unit)}</p>`,`<button class="primary" data-explore-register="${r.unit==='pasos'?'steps':r.unit==='km'?'cardio':'retos'}">Registrar avance</button>`)}><span>${esc(r.name)}<strong>${f(r.completed)} / ${f(r.target)} ${esc(r.unit)}</strong></span><progress max="${r.target||1}" value="${Math.min(r.target,r.completed)}"></progress></button>`).join('')}</div>`;
  }
  function comparison() {
    if(!compare)return ''; if(week()===1)return '<p class="explore-empty">No hay una semana anterior en este programa.</p>';
    const a=weekReview(week()),b=weekReview(week()-1),p=getProgram(),wa=C.series(p);
    const ca=M.cardio(p,selectedDates()),cb=M.cardio(p,M.days(C.datePlus(p.start,(week()-2)*7),7));
    return `<div class="explore-compare"><h3>S${week()} frente a S${week()-1}</h3><p>Balance: ${a.n} vs. ${b.n} días cerrados. ${a.n<7||b.n<7?'Comparación parcial: las semanas tienen registros incompletos.':''}</p><dl><dt>Peso promedio</dt><dd>${wa[week()]?.actual!=null&&wa[week()-1]?.actual!=null?f(wa[week()].actual-wa[week()-1].actual)+' kg':'Faltan pesadas'}</dd><dt>Actividades de fuerza completadas</dt><dd>${f(a.strengthDone-b.strengthDone)}</dd><dt>Cardio</dt><dd>${f(ca.minutes-cb.minutes)} min</dd><dt>Déficit confirmado</dt><dd>${a.n&&b.n?f(a.defSum-b.defSum)+' kcal':'Faltan días cerrados'}</dd></dl></div>`;
  }
  function render() {
    details=[];
    return `<section class="explorer" id="progressExplorer"><nav class="explore-tabs" aria-label="Gráfico de progreso">${Object.entries(names).map(([k,n])=>`<button data-explore-metric="${k}" aria-pressed="${metric===k}">${n}</button>`).join('')}</nav><div class="explore-controls">${['weight','strength'].includes(metric)?`<button data-explore-period="month" aria-pressed="${period==='month'}">4 semanas</button><button data-explore-period="all" aria-pressed="${period==='all'}">Programa</button>`:''}<button data-explore-compare aria-pressed="${compare}">Comparar semanas</button></div>${comparison()}<article class="explore-chart" data-metric="${metric}">${({weight:weightView,balance:energyView,strength:strengthView,cardio:cardioView,challenges:challengesView})[metric]()}</article></section>`;
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button,[data-detail-index]');if(!b)return;
    if(b.hasAttribute('data-detail-index')){const d=details[Number(b.dataset.detailIndex)];if(d)dialog(d.label,d.body,d.action);return;}
    if(b.dataset.exploreDate){document.getElementById('progressDetail')?.close();openDate(b.dataset.exploreDate);return;}
    if(b.dataset.exploreRegister){document.getElementById('progressDetail')?.close();if(b.dataset.exploreRegister==='steps')openDate(window.fitSheetDate?.()||selectedDates()[0]);else openTraining(b.dataset.exploreRegister);return;}
    let changed=false;
    if(b.dataset.exploreMetric && names[b.dataset.exploreMetric]){metric=b.dataset.exploreMetric;changed=true;}
    if(b.dataset.explorePeriod){period=b.dataset.explorePeriod;changed=true;}
    if(b.dataset.exploreBalance){balanceMode=b.dataset.exploreBalance;changed=true;}
    if(b.dataset.exploreLoad){loadMode=b.dataset.exploreLoad;changed=true;}
    if(b.hasAttribute('data-explore-forecast')){forecast=!forecast;changed=true;}
    if(b.hasAttribute('data-explore-compare')){compare=!compare;changed=true;}
    if(changed){const fromPillar=b.classList.contains('wp-detail');rerender();if(fromPillar)document.getElementById('progressExplorer')?.scrollIntoView({behavior:'smooth',block:'start'});const sel=b.dataset.exploreMetric?'[data-explore-metric="'+metric+'"]':b.hasAttribute('data-explore-forecast')?'[data-explore-forecast]':null;if(sel)root.querySelector('#progressExplorer '+sel)?.focus({preventScroll:true});}
  });
  root.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('circle[data-detail-index]')){e.preventDefault();const d=details[Number(e.target.dataset.detailIndex)];if(d)dialog(d.label,d.body,d.action);}});
  root.addEventListener('change',e=>{if(e.target.id==='exploreExercise'){exercise=e.target.value;rerender();document.getElementById('exploreExercise')?.focus({preventScroll:true});}});
  return {render,select:k=>{if(names[k])metric=k;}};
};
