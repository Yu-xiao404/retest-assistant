'use strict';
// Synthetic fixture + automated clicks only. This is not a human verification.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),p=require('node:path');
const H=require('../jarvis_first/workbench/host.cjs'),{createServer}=require('./host-review.cjs');
function fixture(suffix='missing'){
 const q={initial:'教学样件 ZZ804 在 A 路初测偏高。',backup:'B 路使用标准负载实测正常，工况至交班未变。',reference:'参考件 DD609 独立实测正常。',cross:'ZZ804 在 B 路已复测，测量时同工况。',back:suffix==='missing'?'DD609 明确本轮未在 A 路复测。':suffix==='done'?'DD609 本轮已在 A 路完成复测。':'便签记 DD609 计划回 A 路复测，是否完成未知。'};
 const item={id:'local-http-dev-'+suffix,text:Object.values(q).join('')};
 const opt={missing:'missing',done:'done',unknown:'unknown'}[suffix];
 const facts={id:item.id,initial:{id:'ZZ804',channel:'A',quote:q.initial},backup:{channel:'B',state:'yes',quote:q.backup},reference:{id:'DD609',state:'yes',quote:q.reference},cross:{id:'ZZ804',channel:'B',state:'done',quote:q.cross},reference_original:{id:'DD609',channel:'A',state:opt,quote:q.back}};
 const pending=H.draft(item,facts);assert.equal(pending.status,'pending-review');
 const reviews=Object.fromEntries(pending.inspection.fields.map(k=>[k,{checked:true,value:pending.inspection.initial[k]}]));
 reviews.sampleTest.atMeasurementCurrent=true;reviews.sampleTest.supplement={text:item.text,locator:'synthetic://local-http-dev/qualification'};
 reviews.referenceTest.missingConfirmation=opt==='missing'?'explicit_not_done':opt==='unknown'?'uncertain':'unselected';return {pending,reviews};
}
async function station(t,suffix='missing'){
 const {pending,reviews}=fixture(suffix),dir=fs.mkdtempSync(p.join(os.tmpdir(),'host-ui-test-')),file=p.join(dir,'pending.json');
 fs.writeFileSync(file,JSON.stringify(pending));
 const s=createServer(file,{simulationOnly:true});
 await new Promise(r=>s.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+s.address().port;
 t.after(async()=>{await new Promise(r=>s.close(r));fs.rmSync(dir,{recursive:true,force:true});});
 const get=async route=>await fetch(base+route);
 let init=await (await get('/host/pending')).json();
 const body=(seq,selected=reviews,disputed=false)=>({token:init.token,pendingSha256:init.pendingSha256,seq,reviews:selected,disputed});
 const post=async(route,obj,extra={})=>{const r=await fetch(base+route,{method:'POST',headers:{'content-type':'application/json',...extra},body:JSON.stringify(obj)});return{code:r.status,d:await r.json()};};
 return {base,get,post,body,file,pending,reviews};
}
test('actual localhost UI: fixed pending; no incomplete or stale ticket; generated separate from download',async t=>{
 const x=await station(t);
 assert.equal((await x.get('/')).status,200);assert.equal((await x.get('/host-review.js')).status,200);
 assert.equal((await x.post('/host/review',x.body(0,{}))).d.board.reference,null);
 assert.equal((await x.post('/host/ticket',x.body(0,{}))).code,409);
 assert.equal((await x.post('/host/review',{...x.body(1),pending:{bogus:true}})).code,403);
 const r=await x.post('/host/review',x.body(1));assert.equal(r.code,200);assert.equal(r.d.receiptAllowed,true);assert.equal(r.d.draft.actions[0].id,'DD609');assert.equal(r.d.draft.actions[0].channel,'A');assert.ok(r.d.board.reference);assert.equal(r.d.release,false);
 assert.equal((await x.post('/host/download',x.body(1))).code,409);
 const make=await x.post('/host/ticket',x.body(1));assert.equal(make.code,200);assert.equal(make.d.receiptState,'generated');assert.equal(make.d.draft,undefined);
 const d=await x.post('/host/download',x.body(1));assert.equal(d.code,200);assert.equal(d.d.ticketId,make.d.ticketId);assert.equal(d.d.receiptState,'download-requested');assert.equal(d.d.simulationOnly,true);assert.equal(d.d.signature,null);assert.equal(d.d.operatorSignatureVerified,false);assert.equal(d.d.release,false);
 assert.equal((await x.post('/host/review',x.body(2,{}))).code,200);assert.equal((await x.post('/host/download',x.body(1))).code,409);
});
test('dispute irreversibly invalidates old ticket, false re-confirmation requires new session',async t=>{
 const x=await station(t);
 assert.equal((await x.post('/host/review',x.body(1))).code,200);
 assert.equal((await x.post('/host/ticket',x.body(1))).code,200);
 assert.equal((await x.post('/host/review',x.body(2,x.reviews,true))).d.board.reference,null);
 assert.equal((await x.post('/host/download',x.body(1))).code,409);
 assert.equal((await x.post('/host/review',x.body(3))).code,409);
});
test('changed pending bytes revoke and stay revoked',async t=>{
 const x=await station(t);
 assert.equal((await x.post('/host/review',x.body(1))).code,200);assert.equal((await x.post('/host/ticket',x.body(1))).code,200);
 const saved=fs.readFileSync(x.file);fs.writeFileSync(x.file,saved.toString()+' ');
 assert.equal((await x.post('/host/download',x.body(1))).code,409);
 fs.writeFileSync(x.file,saved);assert.equal((await x.post('/host/download',x.body(1))).code,409);
});
test('completed stop and completed clarification tickets have zero actions and points',async t=>{
 for(const suffix of ['done','unknown']){
  const x=await station(t,suffix);const v=await x.post('/host/review',x.body(1));
  assert.equal(v.code,200);assert.equal(v.d.draft.decision,suffix==='done'?'stop':'ask');
  assert.equal(v.d.draft.actions.length,0);assert.equal(v.d.board.reference,null);
  assert.equal((await x.post('/host/ticket',x.body(1))).code,200);
  const d=await x.post('/host/download',x.body(1));assert.equal(d.code,200);
  assert.equal(d.d.receiptKind,suffix==='done'?'stop':'clarification-only');assert.equal(d.d.release,false);assert.equal(d.d.signature,null);
 }
});
test('foreign origin, tampered token, failure then source cannot form a ticket',async t=>{
 const x=await station(t);
 assert.equal((await x.post('/host/review',x.body(1),{origin:'https://foreign.invalid'})).code,403);
 assert.equal((await x.post('/host/review',{...x.body(1),token:'wrong'})).code,403);
 const reviews=structuredClone(x.reviews);reviews.anomaly.value.channel='B'; // no corrected quote
 const v=await x.post('/host/review',x.body(2,reviews));assert.equal(v.d.receiptAllowed,false);assert.equal(v.d.board.reference,null);
 assert.equal((await x.post('/host/ticket',x.body(2,reviews))).code,409);
});
module.exports={fixture};
test('actual UI JS state transitions against localhost, minimal DOM harness (NOT browser rendering)',async t=>{
 const vm=require('node:vm'),x=await station(t),downloadClicks=[];
 class El{
   constructor(tag){this.tag=tag;this.children=[];this.parent=null;this._text='';this.value='';this.checked=false;this.hidden=false;this.disabled=false;this.onclick=null;}
   set textContent(s){this._text=String(s);this.children=[];}
   get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
   get lastChild(){return this.children.at(-1);}
   append(...els){for(let e of els){if(typeof e==='string')e=doc.createTextNode(e);e.parent=this;this.children.push(e);}}
   replaceChildren(...els){this._text='';this.children.forEach(c=>c.parent=null);this.children=[];this.append(...els);}
   remove(){if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);}
   querySelector(tag){return query(this,e=>e.tag===tag);}
   click(){if(this.disabled)return;if(this.tag==='a'&&this.download)downloadClicks.push(this.download);this.onclick?.();}
 }
 function query(root,test){if(test(root))return root;for(const child of root.children){const found=query(child,test);if(found)return found;}return null;}
 const body=new El('body'),doc={body,createElement:t=>new El(t),createTextNode:s=>{const e=new El('#text');e.textContent=s;return e;},getElementById:id=>query(body,e=>e.id===id)};
 for(const id of ['modelStatus','overview','issue','current','receipt','list','source','rejectBox','dispute']){const e=new El('section');e.id=id;body.append(e);if(id==='source')e.append(new El('p'));}
 vm.runInNewContext(fs.readFileSync(p.join(__dirname,'host-review.js'),'utf8'),{document:doc,URL,Blob,fetch:(url,o)=>fetch(x.base+url,o)});
 const $=doc.getElementById,until=async f=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,10));}throw Error('DOM wait expired');};
 await until(()=>$('option-A'));assert.match($('progress').textContent,/0 \/ 5/);assert.equal($('make'),null);
 $('option-A').click();$('option-yes').click();$('option-yes').click();$('useOriginal').click();$('atMeasurement').checked=true;$('option-done').click();
 assert.match($('progress').textContent,/4 \/ 5/);assert.equal($('make'),null);
 $('option-missing').click();await until(()=>$('make')&&!$('make').disabled);assert.match($('title').textContent,/只补 DD609/);assert.match($('hint').textContent,/R1 静态参照/);
 $('make').click();await until(()=>$('download'));assert.match($('phase').textContent,/尚未发起下载/);assert.equal(downloadClicks.length,0);
 $('download').click();await until(()=>downloadClicks.length===1);assert.match($('phase').textContent,/已发起下载/);
 $('row4').click();assert.equal($('download'),null);$('option-missing').click();await until(()=>$('make')&&!$('make').disabled);$('make').click();await until(()=>$('download'));
 fs.appendFileSync(x.file,' ');$('download').click();await until(()=>$('phase').textContent.includes('下载取消'));assert.equal(downloadClicks.length,1);
});
