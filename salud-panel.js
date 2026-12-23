'use strict';
const EvoHealthPanel=(()=>{
  const metrics={
    BodyMass:['Peso','kg'],BodyFatPercentage:['Grasa corporal','%'],LeanBodyMass:['Masa magra','kg'],
    MuscleMass:['Masa muscular','kg'],WaistCircumference:['Cintura','cm'],Water:['Agua corporal','%'],BodyMassIndex:['IMC','']
  };
  const format=n=>n.toLocaleString('es-CR',{maximumFractionDigits:2});
  const dateLabel=d=>d.split('-').reverse().join('/');
  const {regions,regionOf,label}=EvoBody;
  function readings(items,apple,program,today){
    const series={};
    for(const key of Object.keys(metrics))series[key]=new Map();
    function put(key,date,value,source){
      const day=date.slice(0,10);
      if(!Object.hasOwn(metrics,key)||!/^\d{4}-\d\d-\d\d$/.test(day)||day>today||!Number.isFinite(value)||value<=0)return;
      series[key].set(day,{day,value,source});
    }
    if(/^\d{4}-\d\d-\d\d$/.test(program?.start)){
      const date=new Date(program.start+'T12:00:00Z');
      if(Number.isFinite(+date)){
        put('BodyMass',program.start,Number(program.initialWeight),'Inicio de EVÓ');
        for(let i=0;i<112;i++){
          const key=[null,'weight1','weight4','weight2','weight5','weight3'][date.getUTCDay()];
          if(key)put('BodyMass',date.toISOString(),Number(program.weeks?.[1+Math.floor(i/7)]?.[key]),'EVÓ');
          date.setUTCDate(date.getUTCDate()+1);
        }
      }
    }
    for(const x of apple.slice().sort((a,b)=>a.date.localeCompare(b.date))){
      if(x.unit===metrics[x.type]?.[1])put(x.type,x.date,x.value,'Apple Salud · '+x.source);
    }
    for(const r of items.slice().reverse())if(r.kind==='Composición corporal'){
      for(const [key,v] of Object.entries(r.metrics))put(key,r.day,v,r.provider||'Expediente');
    }
    return Object.fromEntries(Object.entries(series).map(([k,s])=>[k,[...s.values()].sort((a,b)=>a.day.localeCompare(b.day))]));
  }
  function appleRows(){
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open('fittrack.apple-health.v1',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('records');
      request.onerror=request.onblocked=()=>reject(Error());
      request.onsuccess=()=>{
        const db=request.result;
        try{
          const q=db.transaction('records','readonly').objectStore('records').getAll();
          q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(Error());
        }catch(e){reject(e)}finally{db.close()}
      };
    });
  }
  function init({$,node,btn,show,fields,localDay,rangeLabel}){
    const box=(tag,cls,text='')=>{const e=node(tag,text);e.className=cls;return e};
    const svg=(tag,attrs)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e};
    let metric='BodyMass';
    for(const [key,[name,unit]] of Object.entries(metrics)){
      const l=node('label',name+(unit?' · '+unit:'')),i=node('input');
      i.id='measure'+key;i.type='number';i.inputMode='decimal';i.min='0.01';i.step='any';
      if(unit==='%')i.max='100';
      l.append(i);$('measures').append(l);
    }
    $('region').add(new Option('Sin asignar',''));
    for(const r of regions)$('region').add(new Option(r,r));
    function fill(r){
      for(const k of Object.keys(metrics))$('measure'+k).value=r?.metrics?.[k]??'';
      $('region').value=r?regionOf(r):'';
      $('phase').value=r?.phase||(r?'Sin clasificar':'Activa');
      $('pain').value=r?.pain??'';
    }
    function controls(){
      const k=$('kind').value;
      $('composition').hidden=$('composition').disabled=k!=='Composición corporal';
      $('lesion').hidden=$('lesion').disabled=k!=='Lesiones';
    }
    function collect(r){
      if(r.kind==='Composición corporal'){
        r.metrics={};
        for(const k of Object.keys(metrics)){
          const v=$('measure'+k).value;
          if(v!=='')r.metrics[k]=Number(v);
        }
        if(!Object.keys(r.metrics).length)throw Error('Ingresá al menos una medición.');
        if(r.day>localDay())throw Error('La medición no puede tener una fecha futura.');
      }
      if(r.kind==='Lesiones'){
        r.region=$('region').value;r.phase=$('phase').value;
        if($('pain').value!=='')r.pain=Number($('pain').value);
        if(!r.zone)r.zone=r.region;
      }
    }
    function describe(card,r){
      if(r.kind==='Composición corporal')card.append(node('p',Object.entries(r.metrics).map(([k,v])=>metrics[k][0]+' '+format(v)+' '+metrics[k][1]).join(' · ')));
      if(r.kind==='Lesiones')card.append(node('p',[regionOf(r)||'Sin asignar',r.phase||'Sin clasificar',r.pain!=null?'Dolor '+r.pain+'/10':''].filter(Boolean).join(' · ')));
    }
    function create(kind,region=''){
      show('add');$('kind').value=kind;fields();
      $('region').value=region;
      $('title').value=region?'Lesión · '+region:kind==='Composición corporal'?kind:'';
      $('editorTitle').textContent=kind==='Lesiones'?'Registrar lesión':'Nueva medición';
    }
    function trend(root,rows){
      const [name,unit]=metrics[metric],last=rows.at(-1);
      root.replaceChildren(node('h3',name+' · últimas 12 mediciones'));
      if(!last){root.append(node('p','Sin mediciones. Agregá una lectura o importá tus datos desde Perfil → Apple Salud.'));return}
      root.append(node('p',dateLabel(last.day)+' · '+last.source));
      const sample=rows.slice(-12);
      if(sample.length>1){
        const values=sample.map(r=>r.value),lo=Math.min(...values),hi=Math.max(...values);
        const points=sample.map((r,i)=>[10+i*380/(sample.length-1),hi===lo?53:94-82*(r.value-lo)/(hi-lo)]);
        const chart=svg('svg',{viewBox:'0 0 400 108',role:'img','aria-label':name+' de '+format(values[0])+' a '+format(last.value)+' '+unit});
        for(const y of [12,53,94])chart.append(svg('path',{d:'M10 '+y+'H390',stroke:'#354050','stroke-dasharray':'3 4'}));
        chart.append(svg('polyline',{points:points.map(p=>p.join(',')).join(' '),fill:'none',stroke:'#ffe600','stroke-width':2.5}));
        points.forEach(([cx,cy],i)=>{
          const c=svg('circle',{cx,cy,r:4,fill:'#ffe600'}),title=svg('title',{});
          title.textContent=dateLabel(sample[i].day)+' · '+format(sample[i].value)+' '+unit;c.append(title);chart.append(c);
        });
        const ends=box('div','row');ends.append(node('small',dateLabel(sample[0].day)+' · '+format(values[0])+' '+unit),node('small',dateLabel(last.day)+' · '+format(last.value)+' '+unit));
        root.append(chart,ends);
      }else root.append(node('p','Con una segunda fecha verás la evolución.'));
      const details=node('details');details.append(node('summary','Ver mediciones y fuentes'));
      for(const x of sample.reverse())details.append(node('p',dateLabel(x.day)+' · '+format(x.value)+' '+unit+' · '+x.source));
      root.append(details);
    }
    async function overview(items,token,current){
      const root=$('dashboard'),head=box('div','row health-head');
      head.append(node('h2','Composición corporal'),btn('+ Medición',()=>create('Composición corporal')));
      const tiles=box('div','body-tiles'),plot=node('section'),note=node('p');
      root.append(head,tiles,plot,note);
      const labs=items.filter(x=>x.kind==='Laboratorio'&&x.values.length).sort((a,b)=>b.day.localeCompare(a.day));
      const injuries=items.filter(x=>x.kind==='Lesiones'),active=injuries.filter(r=>['Activa','En recuperación'].includes(r.phase));
      const lab=node('section'),body=node('section'),summary=box('div','health-pair');
      lab.append(node('h3','Último laboratorio'));
      if(labs.length){
        const r=labs[0],flags=r.values.filter(rangeLabel);
        lab.append(node('p',r.title+' · '+dateLabel(r.day)),node('strong',flags.length+' fuera de rango de '+r.values.length+' resultados'));
        for(const x of flags)lab.append(box('p','lab-alert',x.name+' · '+format(x.value)+' '+x.unit+' '+rangeLabel(x)));
        const unknown=r.values.filter(x=>HealthVault.rangeStatus(x)===null).length;
        if(unknown)lab.append(node('p',unknown+' sin referencia evaluable.'));
        lab.append(btn('Ver evolución',()=>show('graphs')));
      }else lab.append(node('p','Todavía no hay resultados numéricos.'),btn('Agregar laboratorio',()=>show('add')));
      body.append(node('h3','Lesiones'),node('p',injuries.length+' registros en total'),node('strong',active.length+' activas o en recuperación'));
      for(const x of active.slice(0,3))body.append(node('p',x.title+' · '+dateLabel(x.day)));
      body.append(btn('Ver lesiones',()=>{show('home');$('filter').value='Lesiones';$('filter').dispatchEvent(new Event('change'))}));
      if(injuries.length)body.append(btn('Llevar a «Mi cuerpo» de Perfil',()=>{
        if(!confirm('Se copiarán título, zona, estado, dolor y fecha de '+injuries.length+' lesiones a Perfil. Esa copia no lleva el cifrado del expediente y se sincroniza con tu cuenta. Notas y adjuntos se quedan aquí. ¿Continuar?'))return;
        const rows=injuries.map(r=>({id:'med-'+r.id.replace(/[^\w-]/g,'').slice(0,70),region:regionOf(r),title:r.title.slice(0,80),phase:r.phase||'Sin clasificar',pain:r.pain??null,day:r.day}));
        try{localStorage.setItem('evo.lesiones.traslado',JSON.stringify(rows));note.textContent='Listo: abrí Perfil en EVÓ para verlas en el muñequito.';note.scrollIntoView({block:'center'})}catch{alert('No se pudo copiar. Intentá otra vez.')}
      }));
      summary.append(lab,body);root.append(summary);
      let program,apple=[],unavailable=false;
      try{program=JSON.parse(localStorage.getItem('fittrack.data.v2'))?.program}catch{unavailable=true}
      try{apple=await appleRows()}catch{unavailable=true}
      if(!current(token))return;
      const data=readings(items,apple,program,localDay());
      if(!data[metric].length)metric=Object.keys(data).find(k=>data[k].length)||'BodyMass';
      function draw(){
        tiles.replaceChildren();
        for(const [key,rows] of Object.entries(data)){
          const [title,unit]=metrics[key],last=rows.at(-1),prev=rows.at(-2);
          const card=btn('',()=>{metric=key;draw()});
          card.setAttribute('aria-pressed',key===metric);
          card.append(node('small',title),node('strong',last?format(last.value)+' '+unit:'—'));
          let delta='';
          if(prev){
            const diff=last.value-prev.value;
            delta=' · '+(diff>0?'+':'')+format(diff)+(unit==='%'?' pp':'');
          }
          card.append(node('small',last?dateLabel(last.day)+delta:'Sin datos'));tiles.append(card);
        }
        trend(plot,data[metric]);
      }
      draw();
      note.textContent=(unavailable?'No se pudo leer alguna fuente local. ':'')+'Cambio desde la lectura anterior. Los porcentajes se comparan en puntos porcentuales (pp). Por día se prioriza el expediente, luego Apple Salud y después EVÓ. La copia médica solo incluye las mediciones del expediente.';
    }
    return {overview,fill,collect,fields:controls,describe};
  }
  return Object.assign(init,{readings,regions,regionOf,label});
})();
