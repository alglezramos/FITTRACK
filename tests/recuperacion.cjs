const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const src=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const V=new Function(src('expediente.js')+';return HealthVault')();
const requests=[];
const mail=new Function('fetch',src('correo-salud.js')+';return HealthMail')(async(url,opts)=>{
  requests.push([url,JSON.parse(opts.body)]);
  return new Response(JSON.stringify({factor:'a'.repeat(64)}));
});
(async()=>{
  const pass='frase inicial de prueba',next='contraseña de reemplazo',email='prueba@example.com';
  const original=await V.create(pass);
  original.data.profile.allergies='prueba de migración';
  const old=await V.seal(original,original.data);
  const words=V.phrase();
  assert.equal(words.split(' ').length,24);
  await mail.send(email);
  assert.deepEqual(requests[0][1],{email,create_user:false});
  const factor=await mail.verify(email,'123456');
  await mail.verify(email,'https://ckfmysufhrtnzgnsxfdy.supabase.co/auth/v1/verify?type=magiclink&token='+'f'.repeat(64));
  assert.equal(requests[2][1].hash,'f'.repeat(64));
  await assert.rejects(mail.verify(email,'https://example.org/?token=f'));
  const v=await V.enroll(original.data,pass,factor,words);
  const copy=await V.seal(v,v.data);
  assert(await V.enabled(copy));assert(!await V.enabled(old));
  for(const value of [words,factor,pass,'migración'])assert(!Buffer.from(await copy.arrayBuffer()).includes(value));
  await assert.rejects(V.open(old,factor,'mail'));
  await assert.rejects(V.open(copy,'b'.repeat(64),'mail'));
  await assert.rejects(V.open(copy,V.phrase(),'words'));
  const bad=new Uint8Array(await copy.arrayBuffer());bad[bad.length-1]^=1;
  await assert.rejects(V.open(new Blob([bad]),pass));
  for(const [secret,method] of [[pass,'pass'],[words,'words'],[factor,'mail']]){
    const opened=await V.open(copy,secret,method);
    const changed=await V.replacePassword(opened,secret,method,next);
    const updated=await V.seal(changed,changed.data);
    assert.deepEqual((await V.open(updated,next)).data,v.data);
    await assert.rejects(V.open(updated,pass));
    assert.deepEqual((await V.open(updated,words,'words')).data,v.data);
  }
  assert.deepEqual((await V.open(old,pass)).data,original.data);
  assert.equal(requests.length,3);
  console.log('OK · Expediente original, migración, cambio, correo simulado, frase y recuperación de copias');
})().catch(e=>{console.error(e);process.exitCode=1});
