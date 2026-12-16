const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../supabase/functions/evo-health-verify/index.ts'),'utf8');
const code=require('node:module').stripTypeScriptTypes(src);
let handler;
const deno={env:{get:()=> 'https://test.invalid'},serve:fn=>handler=fn};
let amr='recovery',requests=[];
const mock=async(url,opts)=>{
  requests.push(url);
  if(url.endsWith('grant_type=pkce')){
    const claims=Buffer.from(JSON.stringify({amr:[{method:amr}]})).toString('base64url');
    return Response.json({access_token:'x.'+claims+'.x',user:{id:'a',email_confirmed_at:'2026',email:'test@example.com'}});
  }
  if(url.includes('select=factor'))return Response.json([{factor:'e'.repeat(64)}]);
  return new Response('');
};
new Function('Deno','fetch',code)(deno,mock);
const call=body=>handler(new Request('https://test.invalid/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}));
(async()=>{
 const data={email:'test@example.com',auth_code:crypto.randomUUID(),code_verifier:'r'.repeat(64)};
 assert.equal((await call({email:data.email})).status,400);
 assert.equal((await call({...data,email:'invalid@example.com'})).status,403);
 amr='password';assert.equal((await call(data)).status,403);
 assert.equal(requests.some(x=>x.includes('/rest/')),false);
 amr='recovery';assert.equal((await (await call(data)).json()).factor,'e'.repeat(64));
 assert(requests.at(-1).includes('logout?scope=local'));
 console.log('OK · Enlace, cuenta correcta, sesión temporal y rechazo de sesiones ordinarias');
})().catch(e=>{console.error(e);process.exitCode=1});
