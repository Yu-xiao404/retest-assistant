'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const B=require('./blocked-review.cjs'),O=require('./open-result.cjs');
const base={schema:'retest-host-draft-v1',status:'blocked-needs-clarification',release:false,reviewRequired:true,signature:null,ticketIssued:false,actions:[],board:{reference:null,release:false},import:null,inspection:null};
const source='虚构：样件S19在A路初测偏高。备用路资格不清。参考件D82计划复测。<script>test()</script>';
function fixture(p=base,note='请确认D82本轮是否已实际复测？请核对来源。<img src=x onerror=attack()>是否有证据？'){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'blocked-review-test-')),file=path.join(dir,'pending.json'),n=path.join(dir,'operator-note.txt');
 const candidateFacts={id:'DEMO-01',initial:{id:'S19',channel:'A',quote:'样件S19在A路初测偏高。'},backup:{channel:null,state:'unknown',quote:'备用路资格不清。'},reference:{id:'D82',state:'unknown',quote:'wrong fabricated quote'},cross:{id:'S19',channel:'B',state:'unknown',quote:null},reference_original:{id:'D82',channel:'A',state:'unknown',quote:'参考件D82计划复测。'}};
 fs.writeFileSync(file,JSON.stringify({sourceRecord:{id:'DEMO-01',text:source},candidateFacts,...p}));if(note!==null)fs.writeFileSync(n,note);
 return {dir,file,n};
}
async function run(f,fn,{note=true,unified=false}={}){
 const s=unified?O.selectServer(f.file,note?f.n:undefined).server:B.createServer(f.file,note?f.n:undefined);
 await new Promise(r=>s.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+s.address().port;
 try{await fn(url,s);}finally{await new Promise(r=>s.close(r));}
}
test('localhost source and exact question, matching quote only, HTML escape, strict CSP',async()=>{
 await run(fixture(),async url=>{
  const r=await fetch(url+'/');assert.equal(r.status,200);const x=await r.text();
  assert.match(x,/宿主原话、未经独立验证，非操作指令/);assert.match(x,/请确认D82本轮是否已实际复测？/);assert.match(x,/不得派测/);
  assert.match(x,/备用路资格不清。/);assert.match(x,/无可逐字对齐的引文/);assert.ok(!x.includes('wrong fabricated quote'));
  assert.ok(!x.includes('<script>')&&!x.includes('<img src'));assert.ok(x.includes('&lt;script&gt;')&&x.includes('&lt;img'));assert.ok(!x.includes('请核对来源。'));
  assert.match(r.headers.get('content-security-policy'),/script-src 'none'/);
  const h=await(await fetch(url+'/health')).json();assert.equal(h.ticketIssued,false);assert.equal(h.release,false);assert.equal(h.board.reference,null);
 });
});
test('no note or source honest fallback via unified selector',async()=>{
 await run(fixture({...base,status:'blocked-invalid-facts',sourceRecord:null,candidateFacts:null},null),async url=>{
 const x=await(await fetch(url+'/')).text();assert.match(x,/未保存可核对原话/);assert.match(x,/未提供可逐字展示的问句/);assert.match(x,/不读取其他文件/);},{note:false,unified:true});
});
test('all action paths, altered requests, traversal/cross-origin refuse without points or writes',async()=>{
 const f=fixture(),before=fs.readFileSync(f.file);await run(f,async url=>{
 for(const [route,method] of [['/host/ticket','POST'],['/host/review','POST'],['/host/download','GET'],['/../../etc/passwd','GET'],['/?file=/etc/passwd','GET'],['/','POST'],['/','PUT']]){
  const r=await fetch(url+route,{method});assert.ok(r.status>=400);const d=await r.json();assert.equal(d.release,false);assert.equal(d.board.reference,null);assert.equal(d.ticketIssued,false);
 }
 assert.equal((await fetch(url+'/',{headers:{Origin:'https://untrusted.invalid'}})).status,403);
 });assert.deepEqual(fs.readFileSync(f.file),before);
});
test('changed note or pending permanently invalidates startup snapshot',async()=>{
 const f=fixture();await run(f,async url=>{assert.equal((await fetch(url+'/')).status,200);const original=fs.readFileSync(f.n);fs.appendFileSync(f.n,'变更？');assert.equal((await fetch(url+'/')).status,409);fs.writeFileSync(f.n,original);assert.equal((await fetch(url+'/')).status,409);});
 const g=fixture();await run(g,async url=>{fs.appendFileSync(g.file,' ');assert.equal((await fetch(url+'/health')).status,409);});
});
test('wrong status, forged release/points/signature, unexpected path, symlink all reject',()=>{
 for(const p of [{...base,status:'pending-review'},{...base,release:true},{...base,signature:'fake'},{...base,ticketIssued:true},{...base,actions:[{id:'X'}]},{...base,board:{reference:{points:['P1']},release:false}}])assert.throws(()=>{const f=fixture(p);B.createServer(f.file,f.n);});
 const f=fixture(),g=fixture();assert.throws(()=>B.createServer(f.file,g.n));
 const bad=path.join(f.dir,'another-note.txt');fs.writeFileSync(bad,'private');assert.throws(()=>B.createServer(f.file,bad));
 if(process.platform!=='win32'){fs.unlinkSync(f.n);fs.symlinkSync(g.n,f.n);assert.throws(()=>B.createServer(f.file,f.n));}
});
