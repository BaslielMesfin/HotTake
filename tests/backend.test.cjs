const {test}=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{openBackend}=require('../backend.cjs');
test('shared accounts, authorization, challenges, moderation, and persistence',async()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'hottakes-test-')),filename=path.join(temp,'test.sqlite');let backend=openBackend(filename);const server=http.createServer((req,res)=>backend.api(req,res));await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 async function api(route,body,cookie='',extra={}){const r=await fetch(origin+'/api/'+route,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json',Origin:origin}:{}),Cookie:cookie,...extra},body:body?JSON.stringify(body):undefined});return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}}
 try{
 assert.equal((await api('action',{type:'vote',postId:'t1',side:'agree'})).status,401);
 const a=await api('signup',{handle:'testalice',name:'Alice',password:'test-password-alice'}),b=await api('signup',{handle:'testbob',name:'Bob',password:'test-password-bob'});assert.equal(a.status,200);assert.equal(b.status,200);assert.ok(a.cookie);assert.notEqual(a.body.user.id,b.body.user.id);
 assert.equal((await api('signup',{handle:'testalice',name:'Impostor',password:'test-password-more'})).status,409);
 assert.equal((await api('login',{handle:'testalice',password:'incorrect-password'})).status,401);
 assert.equal((await api('action',{type:'post',text:'Denied',category:'Life'},a.cookie,{Origin:'https://evil.example'})).status,403);
 assert.equal((await api('action',{type:'moderate',decision:'hide',targetId:'t1'},a.cookie)).status,403);
 let r=await api('action',{type:'post',text:'A new shared opinion',category:'Life'},a.cookie);assert.equal(r.status,200);const id=r.body.posts.find(p=>p.text==='A new shared opinion').id;assert.ok((await api('state',null,b.cookie)).body.posts.some(p=>p.id===id));
 assert.equal((await api('action',{type:'delete',postId:id},b.cookie)).status,403);
 assert.equal((await api('action',{type:'reply',postId:id,text:'Before voting'},b.cookie)).status,400);
 await api('action',{type:'vote',postId:id,side:'agree'},a.cookie);await api('action',{type:'vote',postId:id,side:'agree'},a.cookie);r=await api('state');assert.equal(r.body.posts.find(p=>p.id===id).a,1);
 r=await api('action',{type:'challenge',postId:id,handle:'testbob'},a.cookie);assert.equal(r.status,200);r=await api('state',null,b.cookie);assert.equal(r.body.challenges[0].sender_side,null);
 await api('action',{type:'vote',postId:id,side:'disagree'},b.cookie);r=await api('state',null,b.cookie);assert.equal(r.body.challenges[0].sender_side,'agree');assert.equal(r.body.challenges[0].recipient_side,'disagree');
 r=await api('action',{type:'reply',postId:id,text:'A convincing counterargument.'},b.cookie);const reply=r.body.posts.find(p=>p.id===id).replies[0];assert.equal(reply.side,'disagree');
 r=await api('action',{type:'vote',postId:id,side:'disagree',replyId:reply.id},a.cookie);assert.equal(r.status,200);assert.equal(r.body.posts.find(p=>p.id===id).flips,1);assert.ok((await api('state',null,b.cookie)).body.notifications.some(n=>n.kind==='mind_changed'));
 assert.equal((await api('action',{type:'vote',postId:id,side:'agree',replyId:reply.id},a.cookie)).status,400);
 await api('action',{type:'follow',handle:'testalice',enabled:true},b.cookie);assert.ok((await api('state',null,a.cookie)).body.notifications.some(n=>n.kind==='follow'));
 await api('action',{type:'report',postId:id,reason:'Spam'},b.cookie);backend.db.prepare('UPDATE users SET role=? WHERE handle=?').run('admin','testalice');r=await api('state',null,a.cookie);assert.ok(r.body.moderation.reports.length);const report=r.body.moderation.reports[0];
 await api('action',{type:'moderate',decision:'hide',targetId:id,reportId:report.id},a.cookie);assert.ok(!(await api('state',null,b.cookie)).body.posts.some(p=>p.id===id));assert.ok((await api('state',null,b.cookie)).body.notifications.some(n=>n.kind==='report_result'));
 await api('action',{type:'moderate',decision:'restore',targetId:id},a.cookie);assert.ok((await api('state',null,b.cookie)).body.posts.some(p=>p.id===id));
 await api('action',{type:'block',handle:'testalice',enabled:true},b.cookie);assert.ok(!(await api('state',null,b.cookie)).body.posts.some(p=>p.id===id));assert.equal((await api('action',{type:'challenge',postId:'t1',handle:'testbob'},a.cookie)).status,400);
 await api('action',{type:'block',handle:'testalice',enabled:false},b.cookie);
 await api('action',{type:'read'},b.cookie);assert.ok((await api('state',null,b.cookie)).body.notifications.every(n=>n.seen));
 await api('action',{type:'moderate',decision:'suspend',targetId:b.body.user.id},a.cookie);assert.equal((await api('action',{type:'vote',postId:'t1',side:'agree'},b.cookie)).status,401);
 backend.close();backend=openBackend(filename);assert.ok((await api('state',null,a.cookie)).body.posts.some(p=>p.id===id));
 backend.db.exec('DELETE FROM featured; UPDATE posts SET reviewed=0');
 assert.equal((await api('state',null,a.cookie)).body.featuredId,null);
 await api('action',{type:'moderate',decision:'approve',targetId:id},a.cookie);
 r=await api('state',null,a.cookie);assert.equal(r.body.featuredId,id);assert.ok(r.body.notifications.some(n=>n.kind==='featured'));
 await api('action',{type:'moderate',decision:'approve',targetId:'t1'},a.cookie);
 assert.equal((await api('state',null,a.cookie)).body.featuredId,id);
 await api('logout',{},a.cookie);assert.equal((await api('state',null,a.cookie)).body.user,null);
 }finally{await new Promise(r=>server.close(r));backend.close();fs.rmSync(temp,{recursive:true,force:true})}
});
