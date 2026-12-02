/* r121: Small, non-blocking feedback. No persistent user data here. */
window.EvoInteraction = (()=>{
  let toastTimer,restTimer,deadline=0;
  function toast(message,undo) {
    let el=document.getElementById('evoToast');if(!el){el=document.createElement('div');el.id='evoToast';el.className='evo-toast';el.setAttribute('role','status');document.body.append(el);}
    clearTimeout(toastTimer);el.replaceChildren();el.hidden=false;
    const span=document.createElement('span');span.textContent=message;el.append(span);
    if(undo){const b=document.createElement('button');b.textContent='Deshacer';b.onclick=()=>{el.hidden=true;undo();};el.append(b);}
    toastTimer=setTimeout(()=>{el.hidden=true;},10000);
  }
  function rest() {
    let el=document.getElementById('evoRest');if(!el){el=document.createElement('div');el.id='evoRest';el.className='evo-rest';el.setAttribute('aria-label','Descanso opcional');document.body.append(el);}
    clearInterval(restTimer);el.replaceChildren();
    const timer=document.createElement('strong');timer.textContent='Descanso';el.append(timer);
    const stop=()=>{clearInterval(restTimer);el.replaceChildren();};
    const update=()=>{const n=Math.max(0,Math.ceil((deadline-Date.now())/1000));timer.textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0');if(!n){stop();toast('Descanso terminado. Continúa cuando estés listo.');}};
    for(const n of [60,90,120]){const b=document.createElement('button');b.textContent=n+' s';b.onclick=()=>{deadline=Date.now()+n*1000;clearInterval(restTimer);for(const c of [...el.querySelectorAll('button')])if(c!==close)c.remove();update();restTimer=setInterval(update,500);};el.append(b);}
    const close=document.createElement('button');close.textContent='Cerrar';close.onclick=stop;el.append(close);
  }
  function portion(meal,date,onSave) {
    let d=document.getElementById('portionDialog');if(!d){d=document.createElement('dialog');d.id='portionDialog';d.className='evo-sheet';document.body.append(d);}
    const previous=document.activeElement;d.onclose=()=>{if(previous?.isConnected)previous.focus();};
    d.innerHTML='<form method="dialog"><button>Cerrar ×</button></form><h2></h2><p class="portion-date"></p><form id="portionConfirm"><label>Porciones (1 = cantidad original)<div class="portion-stepper"><button type="button" data-minus aria-label="Reducir porción">−</button><input type="number" min="0.05" max="100" step="any" value="1" inputmode="decimal" required aria-label="Porciones"><button type="button" data-plus aria-label="Aumentar porción">+</button></div></label><div class="portion-preview" aria-live="polite"></div><button class="primary" type="submit">Confirmar comida</button></form>';
    d.querySelector('h2').textContent=meal.name;d.querySelector('.portion-date').textContent='Registrar en '+date;
    const input=d.querySelector('input'),preview=d.querySelector('.portion-preview');
    const update=()=>{preview.replaceChildren();if(!input.checkValidity())return;const m=FitProgressModel.scaleMeal(meal,Number(input.value));const kcal=document.createElement('h3');kcal.textContent=m.kcal.toLocaleString('es-CR',{maximumFractionDigits:1})+' kcal';preview.append(kcal);for(const [k,label] of FitMacros.fields){const p=document.createElement('p');p.textContent=label+': '+(FitMacros.known(m.macros?.[k])?m.macros[k].toLocaleString('es-CR',{maximumFractionDigits:1})+' g':'Sin datos');preview.append(p);}};
    input.oninput=update;d.querySelector('[data-minus]').onclick=()=>{input.value=Math.max(.05,(Number(input.value)||1)-.25);update();};d.querySelector('[data-plus]').onclick=()=>{input.value=Math.min(100,(Number(input.value)||1)+.25);update();};
    d.querySelector('#portionConfirm').onsubmit=e=>{e.preventDefault();if(!input.checkValidity())return;const ok=onSave(FitProgressModel.scaleMeal(meal,Number(input.value)));if(ok!==false)d.close();};update();d.showModal();
  }
  return {toast,rest,portion};
})();
