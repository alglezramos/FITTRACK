(() => {
  const normalize = s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const options = list=>[...new Set(list)].map(v=>`<option>${esc(v)}</option>`).join("");
  const gym = document.createElement("dialog");
  gym.className="studio"; gym.setAttribute("aria-label","Biblioteca de ejercicios");
  document.body.append(gym);
  document.addEventListener("click",e=>{
    const button=e.target.closest("#gymOpen,[data-edit-plan],[data-edit-routine]");
    if(!button)return;
    // r168: «Editar» cambia la rutina elegida; «Duplicar» y «Crear» hacen una nueva.
    const editing=Number(button.dataset.editRoutine)||0,source=editing||Number(button.dataset.editPlan),r=editing||Math.max(3,...Object.keys(state.gymPlans||{}).map(Number).filter(Number.isSafeInteger))+1, old=editing?{name:planName(editing)}:state.gymPlans?.[source];
    const exerciseOf=key=>gymBase.get(key)||exerciseBase(key);
    const items=editing&&editing<4?defaultRoutine(editing).filter(x=>!x.unit).map(x=>({key:x.id,...target(x)})):customRoutine(source).map(x=>({key:x.id.slice(("custom-"+source+"-").length),...(x.goal?{n:x.n,reps:x.reps}:target(x))}));
    const extras=editing&&editing<4?baseRoutine(editing).filter(x=>x.unit):[],skip=new Set(state.routineEdits?.[editing]?.skip||[]);
    gym.innerHTML=`<div class="line"><div><small>FUERZA / ${editing?"EDITAR RUTINA":old?"CREAR VARIANTE":"CREAR RUTINA NUEVA"}</small><h2 id="gymHeading">Biblioteca de ejercicios</h2></div><button id="gymClose" aria-label="Cerrar">✕</button></div>
    <div class="split gym-tabs"><button aria-pressed="true" id="browse">Biblioteca</button><button id="aiTab">✦ Crear rutina con IA</button><button id="editGym"></button></div>
    <form id="gymAiForm" hidden></form><div id="finder"><input id="gymQ" type="search" placeholder="Buscar ejercicio" aria-label="Buscar ejercicio">
    <div class="split"><select aria-label="Grupo muscular" id="muscle"><option value="">Todos los grupos</option>${options(EvoCatalog.map(x=>x.muscle))}</select>
    <select aria-label="Equipo" id="gear"><option value="">Todo el equipo</option>${options(EvoCatalog.map(x=>x.equipment))}</select></div><small id="gymCount"></small><div id="gymList"></div></div>
    <form id="gymPlan" hidden><p id="gymOrigin" role="status"></p><label>Nombre de la rutina<input id="gymName" maxlength="45" required value="${esc(editing?old.name:old?old.name+" · variante":"Mi rutina "+(r-3))}"></label>
    <label${editing?" hidden":""}>Al guardar<select id="gymSlot"><option value="0">Guardar en Mis rutinas</option><option value="1">Guardar y seleccionar para hoy</option></select></label>
    <p>${editing?"Los cambios valen desde hoy. Tus entrenos registrados se conservan.":"Tus rutinas quedan disponibles en Mis rutinas. Crear una variante conserva el historial de la original."}</p>
    ${extras.length?`<fieldset class="gym-extras"><legend>Además de los ejercicios</legend>${extras.map(x=>`<label><input type="checkbox" data-extra="${esc(x.id)}" ${skip.has(x.id)?"":"checked"}><span>${esc(x.name)}</span></label>`).join("")}</fieldset>`:""}
    ${editing&&editing<4?"":`<label class="gym-emom"><input type="checkbox" id="gymEmom" ${state.gymPlans?.[source]?.emom?"checked":""}><span>Formato EMOM · una serie por minuto, con reloj</span></label><div class="gym-goals"><b>Sumar a mis retos</b><div>${Object.entries(GOAL_NAMES).map(([k,v])=>`<button type="button" data-add-goal="${k}">＋ ${v}</button>`).join("")}</div></div>`}
    <div id="gymRows"></div><button class="cta" id="gymSave">${editing?"Guardar cambios":"Guardar rutina"}</button>
</form>`;
    const goalOf=key=>gymBase.has(key)?null:exerciseBase(key)?.goal||null;
    const count=()=>{$("editGym").textContent="Mi rutina · "+items.length};
    const list=()=>{
      const found=EvoCatalog.filter(x=>(!$("gear").value||x.equipment===$("gear").value)&&
        (!$("muscle").value||x.muscle===$("muscle").value)&&normalize([x.name,x.muscle,x.equipment].join(" ")).includes(normalize($("gymQ").value.trim())));
      $("gymCount").textContent=found.length+" de 100 ejercicios";
      $("gymList").innerHTML=found.map(x=>`<div class="line card"><details><summary class="gym-label"><img width="64" height="64" alt="" loading="lazy" decoding="async" src="${x.image}"><span><small>${x.muscle} · ${x.equipment}</small>${esc(x.name)}</span></summary>
        <img class="gym-guide" alt="${esc(x.name)}" loading="lazy" decoding="async" src="${x.image}"><p>${esc(x.how)}</p></details>
        <button data-pick="${x.id}" aria-label="Seleccionar ${esc(x.name)}" aria-pressed="${items.some(i=>i.key===x.id)}">${items.some(i=>i.key===x.id)?"✓":"＋"}</button></div>`).join("")||"<p>Probá con otro equipo o grupo.</p>";
      count();
    };
    $("finder").oninput=list;
    $("gymList").onclick=e=>{
      const key=e.target.dataset.pick;if(!key)return;
      const i=items.findIndex(a=>a.key===key);
      if(i<0) items.push({key,...target(gymBase.get(key))});else items.splice(i,1);
      e.target.textContent=i<0?"✓":"＋";e.target.setAttribute("aria-pressed",i<0);count();
    };
    function rows(){
      count();
      $("gymSave").disabled=!items.length;
      $("gymRows").innerHTML=items.map(({key,n,reps,weightLb,restSec},i)=>`<div class="card">
      <div class="ai-review"><img width="50" height="50" alt="" src="${esc(exerciseOf(key).image||"")}"><b>${i+1}. ${esc(goalOf(key)?GOAL_NAMES[goalOf(key)]:exerciseOf(key).name)}${goalOf(key)?` <small>Reto · ${n*reps||0} en total</small>`:""}</b></div><div class="line">
      <label>${goalOf(key)?"Rondas":"Series"}<input data-i="${i}" data-field="n" type="number" inputmode="numeric" min="1" max="20" required value="${n}"></label>
      <label>${goalOf(key)?"Reps por ronda":"Reps"}<input data-i="${i}" data-field="reps" type="number" inputmode="numeric" min="1" max="200" required value="${reps}"></label>
      </div><div class="line evo-target-fields" ${goalOf(key)?"hidden":""}><label>Peso objetivo (${state.inputUnit||"lb"})<input data-i="${i}" data-field="weightLb" type="number" inputmode="decimal" min="0" max="${state.inputUnit==="kg"?900:2000}" step="any" value="${weightLb?toShow(weightLb):""}" placeholder="Opcional"></label><label>Descanso (s)<input data-i="${i}" data-field="restSec" type="number" inputmode="numeric" min="0" max="600" step="1" value="${restSec??""}" placeholder="Automático"></label></div><div class="line"><button type="button" data-up="${i}" aria-label="Subir" ${i?"":"disabled"}>↑</button><button type="button" data-down="${i}" aria-label="Bajar" ${i+1===items.length?"disabled":""}>↓</button><button type="button" data-remove="${i}" aria-label="Quitar">✕</button></div></div>`).join("")||"<p>Usá ＋ en la biblioteca para agregar ejercicios.</p>";
    }
    $("gymRows").oninput=({target:t})=>{const f=t.dataset.field;if(!f)return;const item=items[t.dataset.i];if(["weightLb","restSec"].includes(f)){if(t.value===""||(f==="weightLb"&&Number(t.value)===0))delete item[f];else item[f]=f==="weightLb"?toLb(Number(t.value)):Number(t.value);}else item[f]=t.value===""?"":Number(t.value)};
    $("gymPlan").addEventListener("click",({target:t})=>{
      const goal=t.dataset.addGoal;if(!goal)return;
      const key=goalBase(goal).id;
      if(items.some(x=>x.key===key)){window.EvoInteraction?.toast(GOAL_NAMES[goal]+" ya está en la rutina.");return;}
      items.push({key,n:5,reps:goal==="pullups"?2:goal==="pushups"?10:20});rows();
      window.EvoInteraction?.toast(GOAL_NAMES[goal]+" agregado al final. Muévelo con las flechas.");
    });
    $("gymRows").onclick=({target:t})=>{
      const {up,down,remove}=t.dataset;
      if(remove!=null)items.splice(+remove,1);
      else if(up!=null||down!=null){const i=+(up??down);items.splice(i+(up!=null?-1:1),0,items.splice(i,1)[0])}
      else return;
      rows();
    };
    const stopAI=EvoGymAI.mount(gym,items,(plan,ai)=>{
      items.splice(0,items.length,...plan.items);
      $("gymName").value=plan.name;
      $("gymSlot").value="0";
      $("gymOrigin").textContent=(ai?"Propuesta de IA":"Propuesta por filtros")+" · Revisá los ejercicios y ajustá las series antes de guardar.";
      tab(true);
    });
    gym.onclose=stopAI;
    function openAI(){
      $("gymHeading").textContent="Asistente de entrenamiento";
      $("finder").hidden=$("gymPlan").hidden=true;
      $("gymAiForm").hidden=false;
      $("browse").setAttribute("aria-pressed","false");
      $("editGym").setAttribute("aria-pressed","false");
      $("aiTab").setAttribute("aria-pressed","true");
      gym.scrollTop=0;
    }
    $("aiTab").onclick=openAI;
    function tab(edit){
      $("gymHeading").textContent=edit?"Mi rutina":"Biblioteca de ejercicios";
      stopAI();
      $("gymAiForm").hidden=true;
      $("aiTab").setAttribute("aria-pressed","false");
      $("finder").hidden=edit;$("gymPlan").hidden=!edit;
      $("browse").setAttribute("aria-pressed",!edit);$("editGym").setAttribute("aria-pressed",edit);
      edit?rows():list();gym.scrollTop=0;
    }
    $("browse").onclick=()=>tab(false);$("editGym").onclick=()=>tab(true);
    $("gymPlan").onsubmit=e=>{
      e.preventDefault();
      const plan={name:$("gymName").value.trim()||"Rutina "+(r-3),items};
      if(!items.some(x=>!goalOf(x.key))){window.EvoInteraction?.toast("Agrega al menos un ejercicio de la biblioteca.");return;}
      if(r>3){
        plan.emom=$("gymEmom").checked;
        plan.goals=items.flatMap(({key,n,reps},at)=>goalOf(key)?[{goal:goalOf(key),n,reps,at}]:[]);
        plan.items=items.filter(x=>!goalOf(x.key));
      }
      const off=[...gym.querySelectorAll("[data-extra]")].filter(x=>!x.checked).map(x=>x.dataset.extra);
      if(editing?updateRoutine(editing,plan,off):activatePlan(r,Number($("gymSlot").value),plan))gym.close();
    };
    $("gymClose").onclick=()=>gym.close();
    tab(!!old);gym.showModal();
  });

  // El material editorial permanece en IndexedDB. Solo se conserva el avance por identificador.
  const intro=[
    ["Tu punto de partida","Elegí una habilidad que quieras aprender. Anotá qué podés hacer hoy y una forma sencilla de observar el cambio."],
    ["Del objetivo a la práctica","Definí dónde y cuándo vas a practicar. Elegí una señal que te recuerde empezar."],
    ["Revisión semanal","Compará tu registro con la primera semana. ¿Qué te funcionó y qué cambiarías en la próxima práctica?"]
  ].map(([title,objective],i)=>({title,objective,id:"intro"+i,program:"EVÓ",week:i+1,cohort_label:"Introducción",domain:"Aprendizaje"}));
  function library(value){
    return new Promise((resolve,reject)=>{
      const open=indexedDB.open("evo.academy",1);
      open.onupgradeneeded=()=>open.result.createObjectStore("books");
      open.onerror=()=>reject(open.error);
      open.onsuccess=()=>{
        const db=open.result,tx=db.transaction("books",value===undefined?"readonly":"readwrite"),store=tx.objectStore("books");
        const request=value===undefined?store.get("abc"):value===null?store.delete("abc"):store.put(value,"abc");
        tx.oncomplete=()=>{db.close();resolve(request.result)};
        tx.onabort=()=>{db.close();reject(tx.error)};
      };
    });
  }
  let started=false;
  window.openAcademy=async()=>{
    if(started)return;
    started=true;
    const root=$("academy");
    root.innerHTML=`<small>EVÓ / ABC HUMAN</small><h2>Academia</h2><div class="card">
    <b id="bookTitle">Preparando biblioteca…</b><p>El archivo y el avance quedan en este navegador, fuera del respaldo de EVÓ. Conservá el original. Material pendiente de validación profesional.</p>
    <button id="loadBook">Importar ABC Human · JSON</button> <button id="dropBook" hidden>Quitar archivo</button>
    <input type="file" accept=".json,application/json" hidden id="bookFile"><p role="status" id="bookMsg"></p></div>
    <div class="split"><select id="course" aria-label="Programa"></select><select aria-label="Grupo" id="cohort"></select></div>
    <div class="card"><b id="studied"></b><progress id="learnBar"></progress></div>
    <input type="search" id="learnQ" aria-label="Buscar ficha" placeholder="Buscar tema o semana">
    <select id="learnFilter" aria-label="Filtrar fichas"><option>Todas las fichas</option><option>Pendientes</option><option>Completadas</option><option>Favoritas</option></select><div id="lessons"></div>`;
    let all=intro,flags=new Map();
    try{flags=new Map(JSON.parse(localStorage.getItem("evo.learn")||"[]"));all=await library()||intro}catch{$("bookMsg").textContent="No se pudo recuperar el material local."}
    const cohort=x=>String(x.cohort_label||x.age+" años");
    function draw(){
      const route=all.filter(x=>x.program===$("course").value&&cohort(x)===$("cohort").value);
      const completed=route.filter(x=>flags.get(x.id)&1).length;
      $("studied").textContent=completed+" de "+route.length+" fichas completadas";
      $("learnBar").max=route.length;$("learnBar").value=completed;
      const filter=$("learnFilter").selectedIndex;
      $("lessons").innerHTML=route.map(x=>{
        const flag=flags.get(x.id)||0;
        if(![true,!(flag&1),flag&1,flag&2][filter]||!normalize([x.title,x.domain,x.objective,"Semana "+x.week].join(" ")).includes(normalize($("learnQ").value.trim())))return "";
        const details=[["Objetivo",x.objective],["Concepto",x.theory],["Pregunta",x.question],["Materiales",x.materials],["Seguridad",x.safety],["Práctica",x.steps],["Evidencia",x.evidence],["Evaluación",x.rubric]];
        return `<details class="card"><summary><small>Semana ${esc(x.week)} · ${esc(x.domain||"ABC Human")} ${flag&2?"★":""}</small>${flag&1?"✓ ":""}${esc(x.title)}</summary>
          ${details.filter(d=>d[1]).map(([label,v])=>`<h4>${label}</h4>${Array.isArray(v)?'<ol>'+v.map(line=>'<li>'+esc(line)+'</li>').join("")+'</ol>':'<p>'+esc(v)+'</p>'}`).join("")}
          <div class="split"><button data-mark="1" data-lesson="${esc(x.id)}" aria-pressed="${!!(flag&1)}">${flag&1?"✓ Completada":"Completar"}</button><button data-mark="2" data-lesson="${esc(x.id)}" aria-pressed="${!!(flag&2)}">★ Favorita</button></div></details>`;
      }).join("")||"<p>No hay fichas para este filtro.</p>";
    }
    function groups(){
      $("cohort").innerHTML=options(all.filter(x=>x.program===$("course").value).map(cohort));
      if($("course").value==="ABC ATHLETE"&&Array.from($("cohort").options).some(o=>o.value==="18–39"))$("cohort").value="18–39";
      draw();
    }
    function start(){
      $("bookTitle").textContent=all===intro?"Introducción de EVÓ · 3 fichas":"ABC Human · "+all.length+" fichas";
      $("dropBook").hidden=all===intro;
      $("course").innerHTML=options(all.map(x=>x.program));
      if(all.some(x=>x.program==="ABC ATHLETE"))$("course").value="ABC ATHLETE";
      $("learnQ").value="";$("learnFilter").selectedIndex=0;groups();
    }
    $("lessons").onclick=({target:t})=>{
      const {lesson,mark}=t.dataset;if(!mark)return;
      const next=new Map(flags);next.set(lesson,(flags.get(lesson)||0)^Number(mark));
      try{localStorage.setItem("evo.learn",JSON.stringify([...next]));flags=next;draw()}
      catch{$("bookMsg").textContent="No se pudo guardar el avance."}
    };
    $("course").onchange=groups;$("cohort").onchange=$("learnFilter").onchange=$("learnQ").oninput=draw;
    $("loadBook").onclick=()=>$("bookFile").click();
    $("dropBook").onclick=async()=>{
      if(!confirm("¿Quitar el archivo de este navegador? El avance se conserva."))return;
      try{await library(null);all=intro;start();$("bookMsg").textContent=""}catch{$("bookMsg").textContent="No se pudo quitar el archivo."}
    };
    $("bookFile").onchange=async({target:t})=>{
      const file=t.files[0];if(!file)return;t.value="";
      try{
        if(file.size>20000000)throw Error();
        const data=JSON.parse(await file.text()),weeks=data.weeks||data;
        if(!Array.isArray(weeks)||!weeks.length||weeks.length>5000||weeks.some(x=>!x||!["id","program","title"].every(k=>typeof x[k]==="string"&&x[k].trim())||!Number.isInteger(x.week)||!(x.age||x.cohort_label))||new Set(weeks.map(x=>x.id)).size!==weeks.length)throw Error();
        if(all!==intro&&!confirm("¿Reemplazar el archivo actual?"))return;
        await library(weeks);all=weeks;start();$("bookMsg").textContent="Biblioteca importada.";
      }catch{$("bookMsg").textContent="No se pudo importar. Revisá el JSON de ABC Human y el espacio disponible."}
    };
    start();
  };
})();
