// Only a fresh, successful verification from this project's email provider can release a factor.
// No clinical information, passwords or OTPs are stored by this endpoint.
const base = Deno.env.get('SUPABASE_URL')!;
const admin = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
const headers = {
  'Access-Control-Allow-Origin':'https://alglezramos.github.io',
  'Access-Control-Allow-Headers':'apikey, content-type, authorization',
  'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Cache-Control':'no-store', 'Content-Type':'application/json'
};
const reply = (status:number, data:unknown={}) => new Response(JSON.stringify(data),{status,headers});
Deno.serve(async (req:Request)=>{
  if(req.method==='OPTIONS')return new Response(null,{headers});
  if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json'))return reply(400);
  let token='';
  try{
    const {email,code,hash,auth_code,code_verifier}=await req.json();
    if(typeof email!=='string'||email.length>254||!email.includes('@'))return reply(400);
    // Keep the original verifier for installed r138 clients during the PWA transition.
    const pkce=typeof auth_code==='string' && /^[a-zA-Z0-9_-]{20,180}$/.test(auth_code)
      && typeof code_verifier==='string' && /^[a-zA-Z0-9_-]{64}$/.test(code_verifier);
    const body=pkce?{auth_code,code_verifier}:typeof code==='string' && /^\d{6,10}$/.test(code)
      ? {email,token:code,type:'email'}
      : typeof hash==='string' && /^[a-zA-Z0-9_-]{32,160}$/.test(hash)
      ? {token_hash:hash,type:'email'} : null;
    if(!body)return reply(400);
    const verified=await fetch(base+(pkce?'/auth/v1/token?grant_type=pkce':'/auth/v1/verify'),{method:'POST',
      headers:{apikey:anon,'Content-Type':'application/json'},body:JSON.stringify(body)});
    if(!verified.ok)return reply(verified.status===429?429:401);
    const session=await verified.json();
    token=session.access_token;
    const u=session.user;
    if(!token||!u?.id||!u.email_confirmed_at||u.email?.toLowerCase()!==email.trim().toLowerCase())return reply(403);
    if(pkce){
      // Inspect only the access token returned directly by this project's Auth server.
      const payload=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
      const claims=JSON.parse(atob(payload.padEnd(Math.ceil(payload.length/4)*4,'=')));
      if(!claims.amr?.some((m:{method:string})=>m.method==='recovery'))return reply(403);
    }
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(u.email.toLowerCase()));
    const address_hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
    const url=base+'/rest/v1/evo_health_recovery';
    const auth={apikey:admin,Authorization:'Bearer '+admin};
    const create=await fetch(url,{method:'POST',headers:{...auth,'Content-Type':'application/json',Prefer:'resolution=ignore-duplicates,return=minimal'},
      body:JSON.stringify({account_id:u.id,address_hash})});
    if(!create.ok)return reply(503);
    const res=await fetch(url+'?select=factor&account_id=eq.'+encodeURIComponent(u.id)+'&address_hash=eq.'+address_hash,{headers:auth});
    if(!res.ok)return reply(503);
    const [row]=await res.json();
    if(!/^[a-f0-9]{64}$/.test(row?.factor||''))return reply(503);
    return reply(200,{factor:row.factor});
  }catch{return reply(503)}
  finally{
    if(token)await fetch(base+'/auth/v1/logout?scope=local',{method:'POST',
      headers:{apikey:anon,Authorization:'Bearer '+token}}).catch(()=>{});
  }
});
