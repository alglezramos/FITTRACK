// El enlace se procesa aquí. Nunca navegamos a una dirección pegada por el usuario.
const HealthMail=(()=>{
  const base='https://ckfmysufhrtnzgnsxfdy.supabase.co';
  const headers={apikey:'sb_publishable_hhXjCPMpNq6AEfCZcT-R4A_kuySNOlI','Content-Type':'application/json'};
  function proof(text){
    const input=text.trim();
    if(/^\d{6,10}$/.test(input))return {code:input};
    let url;
    try{url=new URL(input)}catch{}
    if(url?.origin===base && url.pathname==='/auth/v1/verify' &&
       ['magiclink','email'].includes(url.searchParams.get('type'))){
      const hash=url.searchParams.get('token')||url.searchParams.get('token_hash')||'';
      if(/^[a-zA-Z0-9_-]{32,160}$/.test(hash))return {hash};
    }
    throw Error('Usá el código o copiá la dirección original del enlace de EVÓ sin abrirlo.');
  }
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
  const send=email=>post('/auth/v1/otp',{email,create_user:false});
  async function verify(email,text){
    const result=await post('/functions/v1/evo-health-verify',{email,...proof(text)});
    const {factor}=await result.json();
    if(!/^[a-f0-9]{64}$/.test(factor||''))throw Error('Respuesta de recuperación no válida.');
    return factor;
  }
  return {send,verify};
})();
