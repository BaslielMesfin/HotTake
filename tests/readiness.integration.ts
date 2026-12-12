import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
if(fs.existsSync('.env.local'))process.loadEnvFile('.env.local');
test('health, diagnostics origin checks and invalid pagination fail safely',{timeout:30000},async()=>{
 assert.ok(['localhost','127.0.0.1'].includes(new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname));
 const base='http://127.0.0.1:4188',server=spawn(process.execPath,['.next/standalone/server.js'],{env:{...process.env,HOSTNAME:'127.0.0.1',PORT:'4188',NEXT_PUBLIC_ERROR_REPORTING:'true'},stdio:'ignore',windowsHide:true});
 try{
  let ready=false;for(let i=0;i<50;i++){try{if((await fetch(base+'/api/health')).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,100))}assert.ok(ready);
  assert.deepEqual(await(await fetch(base+'/api/health')).json(),{status:'ok'});
  const page=await fetch(base+'/');assert.equal(page.headers.get('x-content-type-options'),'nosniff');assert.equal(page.headers.get('x-frame-options'),'DENY');
  const snapshot=await fetch(base+'/api/state');assert.equal(snapshot.status,200);assert.match(snapshot.headers.get('server-timing')||'',/snapshot;dur=[\d.]+, total;dur=[\d.]+/);
  const chat=await fetch(base+'/api/conversations');assert.equal(chat.status,401);assert.match(chat.headers.get('server-timing')||'',/auth;dur=[\d.]+, total;dur=[\d.]+/);
  async function diagnostic(body:string,origin=base,contentType='application/json'){return fetch(base+'/api/diagnostics',{method:'POST',headers:{Origin:origin,'Content-Type':contentType},body})}
  assert.equal((await diagnostic(JSON.stringify({kind:'first-take',ms:1120,mobile:true}))).status,204);
  assert.equal((await diagnostic(JSON.stringify({kind:'first-take',ms:-5,mobile:true}))).status,400);
  assert.equal((await fetch(base+'/api/people?q=abc')).status,200);
  assert.equal((await fetch(base+'/api/people?q=abc&after=bad')).status,400);
  const accepted=await diagnostic(JSON.stringify({kind:'runtime'}));assert.equal(accepted.status,200);const data=await accepted.json();assert.match(data.reference,/^[a-f0-9-]{36}$/);assert.deepEqual(Object.keys(data),['reference']);
  assert.equal((await diagnostic('{"kind":"runtime"}','https://other.example')).status,403);
  assert.equal((await diagnostic('{"kind":"runtime","secret":"'+'x'.repeat(200)+'"}')).status,413);
  assert.equal((await diagnostic('{"kind":"other"}')).status,400);
  assert.equal((await diagnostic('{"kind":"runtime"}',base,'text/plain')).status,415);
  assert.equal((await fetch(base+'/api/state?view='+encodeURIComponent(JSON.stringify({limit:10000})))).status,400);
  assert.equal((await fetch(base+'/api/replies?postId=t1&side=agree&cursor=bad')).status,400);
 }finally{server.kill()}
});
