const fs=require('node:fs'), assert=require('node:assert/strict'),path=require('node:path');
global.window=global;
require('../data');require('../catalog');require('../gym-ai');
const {pool,validate,offline}=EvoGymAI;
const options={goal:'Ganar músculo',level:'Intermedio',count:2,focus:'Pecho',prompt:'Rutina corta'};
const available=pool(EvoCatalog,'Pecho',['Mancuernas'],['gym-08']);
assert(available.length>=2&&available.every(x=>x.muscle==='Pecho'&&x.equipment==='Mancuernas'&&x.id!=='gym-08'));
const draft=offline(available,options);
assert(validate(draft,available,2));
assert(!validate(draft,available,3));
assert(!validate({...draft,items:[draft.items[0],draft.items[0]]},available,2));
const src=fs.readFileSync(path.join(__dirname,'../supabase/functions/crear-rutina/index.ts'),'utf8');
const code=require('node:module').stripTypeScriptTypes(src);
let handler,answer=draft,calls=0;
const env={get:k=>({ANTHROPIC_API_KEY:'mock',SUPABASE_URL:'https://test.invalid',ALLOWED_EMAILS:'test@example.org'})[k]};
const run=new Function('Deno','fetch',code+';return catalog;');
const catalog=run({env,serve:f=>handler=f},async(url,init)=>{
 if(url.endsWith('/user'))return Response.json({id:'1',email:'test@example.org',email_confirmed_at:'test'});
 calls++;
 const input=JSON.parse(JSON.parse(init.body).messages[0].content);
 assert.deepEqual(input.catalog.map(row=>row[0]),available.map(x=>x.id));
 return Response.json({content:[{type:'text',text:JSON.stringify(answer)}]});
});
assert.deepEqual(Object.keys(catalog).sort(),EvoCatalog.map(x=>x.id).sort());
const call=(auth=true,other={})=>handler(new Request('https://test.invalid',{method:'POST',headers:auth?{authorization:'Bearer dummy'}:{},body:JSON.stringify({...options,allowed:available.map(x=>x.id),...other})}));
(async()=>{
 assert.equal((await call(false)).status,401);
 assert.equal((await call(true,{allowed:['bad','other']})).status,400);
 assert.equal(calls,0);
 assert.deepEqual(await (await call()).json(),draft);
 for(const change of [{key:'gym-08'},{n:50},{key:draft.items[1].key}]){
  answer={...draft,items:[{...draft.items[0],...change},draft.items[1]]};
  assert.equal((await call()).status,422);
 }
 assert.equal((await call()).status,429);
 console.log('OK · Equipo, exclusiones, catálogo, sesión, límites y respuesta simulada de IA');
})().catch(e=>{console.error(e);process.exitCode=1});
