'use strict';
const assert=require('node:assert/strict');
const adapter=require('../jarvis_first/workbench/model-adapter.cjs');
const env={RETEST_MODEL_LIVE_ACK:'synthetic-only',RETEST_MODEL_ENDPOINT:'https://fixture.invalid/v1/responses',RETEST_MODEL_ID:'protocol-fixture-only',RETEST_MODEL_API_KEY:'mock-NOT-A-REAL-KEY'};
const quotes={initial:'样件 U921 在 A 路初测偏高。',backup:'B 路用标准负载确认正常，此后没有换线。',ref:'参考件 C883 已独立实测正常。',cross:'U921 在 B 路已复测。',back:'C883 明确尚未在 A 路复测。'};
const text='完全虚构测试交班：'+Object.values(quotes).join('');
let calls=0;
const a=adapter.createAdapter({env,fetchImpl:async(url,options)=>{
 calls++;
 const input=JSON.parse(JSON.parse(options.body).input);
 assert.equal(input.text,text);
 const matrix={id:input.id,initial:{id:'U921',channel:'A',quote:quotes.initial},backup:{channel:'B',state:'yes',quote:quotes.backup},reference:{id:'C883',state:'yes',quote:quotes.ref},cross:{id:'U921',channel:'B',state:'done',quote:quotes.cross},reference_original:{id:'C883',channel:'A',state:'missing',quote:quotes.back}};
 return new Response(JSON.stringify({id:'protocol-fixture-only',status:'completed',model:'mock-transport-not-real-model',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify(matrix)}]}]}),{headers:{'content-type':'application/json'}});
}});
Object.assign(adapter,a);
const {server}=require('./server.cjs');
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port;
 const send=async(route,data)=>{const r=await fetch(url+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});return {status:r.status,d:await r.json()};};
 let n=0;const pass=title=>{console.log('PASS '+title);n++;};
 try{
  for(const [route,expected] of [['/','输入新交班'],['/live','模型提取待核草稿'],['/live.js','建议与原话不符']]){
   const r=await fetch(url+route);assert.equal(r.status,200);assert((await r.text()).includes(expected));
  } pass('actual HTTP UI assets reachable, not browser visual verification');
  const h=await (await fetch(url+'/live/health')).json();assert.equal(h.configured,true);assert.equal(calls,0);pass('configured health does not call provider');
  let x=await send('/live/extract',{text,syntheticConfirmed:false});assert.equal(x.status,400);assert.equal(calls,0);pass('consent required');
  x=await send('/live/extract',{text,syntheticConfirmed:true});assert.equal(x.status,200);assert.equal(x.d.ok,true);assert.equal(x.d.release,false);assert.equal(calls,1);const imported=x.d.import,init=x.d.inspection.initial;
  pass('one injected fake protocol fixture request (NOT real model) yields human review draft');
  const empty=await send('/live/review',{import:imported,reviews:{}});assert.equal(empty.status,200);assert.equal(empty.d.draft.decision,'ask');assert.equal(empty.d.board.reference,null);
  assert.equal((await send('/live/ticket',{import:imported,reviews:{}})).status,409);pass('incomplete review no points/no ticket');
  const reviews={};for(const [k,value] of Object.entries(init))reviews[k]={checked:true,value,supplement:{}};
  reviews.referenceTest.missingConfirmation='explicit_not_done';reviews.sampleTest.atMeasurementCurrent=true;reviews.sampleTest.supplement={text,locator:'virtual-test/original'};
  x=await send('/live/review',{import:imported,reviews});assert.equal(x.status,200);assert.equal(x.d.draft.decision,'suggest');assert.equal(x.d.draft.actions.length,1);assert.equal(x.d.draft.actions[0].id,'C883');assert.equal(x.d.draft.actions[0].channel,'A');assert.deepEqual(x.d.board.reference.probe_names,['A1','A2']);assert.equal(x.d.release,false);pass('actual rule and R1 mapping after explicit human-simulated review');
  const t=await send('/live/ticket',{import:imported,reviews});assert.equal(t.status,200);assert.equal(t.d.receiptState,'generated');assert.equal(t.d.release,false);assert.equal(t.d.signature,null);pass('ticket generated without claiming download');
  x=await send('/live/review',{import:imported,reviews,disputed:true});assert.equal(x.d.draft.decision,'ask');assert.equal(x.d.board.reference,null);assert.equal((await send('/live/ticket',{import:imported,reviews,disputed:true})).status,409);pass('operator disputes, no points/no ticket');
  const changed=structuredClone(imported);changed.item.text+=' altered';
  x=await send('/live/review',{import:changed,reviews});assert.equal(x.status,422);assert.equal(x.d.release,false);pass('modified source cannot claim live');
  reviews.referenceTest.value={...reviews.referenceTest.value,state:'unknown'};reviews.referenceTest.missingConfirmation='uncertain';
  x=await send('/live/review',{import:imported,reviews});assert.equal(x.d.draft.decision,'ask');assert.equal(x.d.board.reference,null);pass('uncertainty no points');
  console.log('TOTAL '+n+'/'+n+' integration assertions groups; mocked provider protocol; actual HTTP, actual decision/EDA mapping, no browser/user/device claims.');
 }finally{await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
