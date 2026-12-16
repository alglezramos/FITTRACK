const HealthMail=(()=>{
  const base='https://ckfmysufhrtnzgnsxfdy.supabase.co';
  const headers={apikey:'sb_publishable_hhXjCPMpNq6AEfCZcT-R4A_kuySNOlI','Content-Type':'application/json'};
  async function post(path,body){
    let res;
    try{
      res=await fetch(base+path,{method:'POST',headers,body:JSON.stringify(body),
        credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
    }catch{throw Error('No se pudo contactar con EVÓ. Revisá la conexión.')}
    if(res.status===429)throw Error('Se alcanzó el límite de envíos o intentos. Esperá antes de volver a probar.');
    if(!res.ok)throw Error(path.startsWith('/auth/')?'No se pudo solicitar el correo. Comprobá que tu cuenta esté habilitada para recibir mensajes.':
      res.status>=500?'El servicio de recuperación no está disponible. Intentá más tarde.':'Verificación incorrecta, usada o vencida. Revisá el correo y pedí una nueva.');
    return res;
  }
  const pending='evo.med.link.1';
  const b64url=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  async function send(email,action){
    const verifier=b64url(crypto.getRandomValues(new Uint8Array(48)));
    const challenge=b64url(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
    const request={email,action,verifier,until:Date.now()+3600000};
    const previous=localStorage.getItem(pending);
    localStorage.setItem(pending,JSON.stringify(request));
    try{
      await post('/auth/v1/recover?redirect_to='+encodeURIComponent('https://alglezramos.github.io/FITTRACK/salud.html'),
        {email,code_challenge:challenge,code_challenge_method:'s256'});
    }catch(err){
      if(previous)localStorage.setItem(pending,previous);else localStorage.removeItem(pending);
      throw err;
    }
  }
  async function exchange(auth_code){
    const req=JSON.parse(localStorage.getItem(pending)||'null');
    if(!req||Date.now()>req.until)throw Error('Abrí el enlace en el mismo navegador donde lo solicitaste. Si venció, solicitá otro.');
    if(!/^[a-zA-Z0-9_-]{20,180}$/.test(auth_code))throw Error('Enlace inválido. Solicitá otro.');
    const result=await post('/functions/v1/evo-health-verify',{email:req.email,auth_code,code_verifier:req.verifier});
    const {factor}=await result.json();
    if(!/^[a-f0-9]{64}$/.test(factor||''))throw Error('Respuesta de recuperación no válida.');
    localStorage.removeItem(pending);
    return {factor,action:req.action};
  }
  return {send,exchange};
})();
