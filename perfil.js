(() => {
  const $=id=>document.getElementById(id);
  const portrait='evo.profile.photo.v1';
  function jump(section){
    const target=$('part-'+section);
    target.open=true;
    target.querySelector('summary').focus({preventScroll:true});
    target.scrollIntoView({block:'center'});
  }
  function picture(){
    const box=$('profileInitials');
    if(!box)return;
    box.textContent=box.dataset.initials;
    let src;
    try{src=localStorage.getItem(portrait)}catch{}
    $('clearAvatar').hidden=!src;
    if(src?.startsWith('data:image/jpeg;base64,')){
      const img=document.createElement('img');img.alt='';img.src=src;
      box.replaceChildren(img);
    }
  }
  $('avatarFile').onchange=async e=>{
    const file=e.target.files?.[0];if(!file)return;
    const url=URL.createObjectURL(file);
    try{
      if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024)throw Error();
      const img=new Image();img.src=url;await img.decode();
      const side=Math.min(img.naturalHeight,img.naturalWidth),canvas=document.createElement('canvas');
      canvas.width=canvas.height=240;
      canvas.getContext('2d').drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,240,240);
      localStorage.setItem(portrait,canvas.toDataURL('image/jpeg',.86));
      picture();$('photoHint').textContent='Foto guardada solo en este dispositivo.';
    }catch{$('photoHint').textContent='No se pudo guardar la foto. Probá con un JPG o PNG de menos de 15 MB.'}
    finally{URL.revokeObjectURL(url);e.target.value=''}
  };
  $('clearAvatar').onclick=()=>{localStorage.removeItem(portrait);picture();$('photoHint').textContent=''};
  function badges(){
    const status=(connected,date)=>{
      if(!connected)return 'Sin conectar';
      if(!date||!Number.isFinite(Date.parse(date)))return 'Conectado';
      return 'Última sincronización · '+new Date(date).toLocaleString('es-CR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
    };
    try{
      const w=JSON.parse(localStorage.getItem('evo.whoop')||'{}'), c=window.FitCloud?.state();
      $('caption-cloud').textContent=c?.dirty&&c.session?'Cambios pendientes':status(c?.session,c?.lastSync);
      $('caption-whoop').textContent=status(c?.session && w.connected,w.lastImport);
    }catch{}
  }
  for(const panel of document.querySelectorAll('#settings details[id^="part-"]')){
    panel.addEventListener('toggle',()=>{if(panel.open)badges()});
  }
  const watch=new MutationObserver(badges);
  for(const id of ['cloudCard','whoopCard'])watch.observe($(id),{childList:true,subtree:true});
  function render(p,today){
    const weeks=FitStore.weeks(),pos=FitCalendar.position(p.start,today);
    const done=FitCore.validDate(p.start)&&p.start<=today&&!pos;
    const progress=pos?pos.week:done?weeks:0;
    const percent=100*progress/weeks;
    const name=(p.profile?.name||'').trim();
    const head=$('personalHead');
    head.innerHTML='<div class="identity"><div class="pf-ring" aria-hidden="true"><span id="profileInitials"></span></div><div><h2></h2><small></small></div><button type="button" aria-label="Editar perfil"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16 16 4l4 4L8 20l-5 1zM14 6l4 4"/></svg></button></div><div class="pf-track-head"><span></span><button type="button">Ver plan ›</button></div><div class="pf-track" aria-hidden="true"><div></div></div>';
    head.querySelector('h2').textContent=name||'Tu perfil';
    head.querySelector('small').textContent=p.profile?.athlete||'Personalizá tu perfil';
    $('profileInitials').dataset.initials=name?name.split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase():'EV';
    head.querySelector('.pf-track-head span').textContent=pos?'Semana '+progress+' de '+weeks:done?'Ciclo finalizado':p.start?'Inicio · '+p.start:'Configurá tu programa';
    head.querySelector('.pf-track div').style.width=percent+'%';
    head.style.setProperty('--done',percent+'%');
    head.querySelector('.identity button').onclick=()=>jump('info');
    head.querySelector('.pf-track-head button').onclick=()=>jump('plan');
    picture();badges();
  }
  window.EvoProfile={render};
})();
