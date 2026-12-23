'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const A=require('./model-adapter.cjs');
const workbench=process.env.RETEST_TEST_BASE_WORKBENCH||__dirname;
const AI=require(path.join(workbench,'ai-review.cjs')), service=require(path.join(workbench,'server.cjs'));
const originalPrompt=fs.readFileSync(path.join(workbench,'../live-kit/public-prompt.txt'),'utf8');
const instructions=originalPrompt.slice(0,originalPrompt.indexOf('\n输入编号：'));
const q={
  initial:'异常件 X901 在 A 路初测偏高。',
  backup:'备用 B 路用标准负载确认正常，此后未换线。',
  cross:'X901 已在 B 路实测。',
  ref:'参考件 C88 已独立确认正常，',
  missing:'C88 在 A 路尚未做复测。'
};
const text='虚构台架交班：'+Object.values(q).join('');
const input={text,syntheticConfirmed:true};
const env={RETEST_MODEL_LIVE_ACK:'synthetic-only',RETEST_MODEL_ENDPOINT:'https://configured.invalid/v1/responses',RETEST_MODEL_ID:'test-wire-only',RETEST_MODEL_API_KEY:'mock-key-NOT-real'};
function matrix(id){return {id,initial:{id:'X901',channel:'A',quote:q.initial},backup:{channel:'B',state:'yes',quote:q.backup},reference:{id:'C88',state:'yes',quote:q.ref},cross:{id:'X901',channel:'B',state:'done',quote:q.cross},reference_original:{id:'C88',channel:'A',state:'missing',quote:q.missing}};}
function response(v){return new Response(JSON.stringify(v),{status:200,headers:{'content-type':'application/json','x-request-id':'mock-req-123'}});}
function adapter({modify=x=>x,rawModify=x=>x,style='responses',fetchImpl,customEnv={},timeoutMs=500}={}){
 let calls=0,requests=[];
 const effective={...env,...(style==='chat'?{RETEST_MODEL_ENDPOINT:'https://configured.invalid/v1/chat/completions',RETEST_MODEL_API_STYLE:'chat'}:{}),...customEnv};
 const a=A.createAdapter({env:effective,inspect:AI.inspect,promptLoader:()=>instructions,timeoutMs,fetchImpl:async(url,options)=>{
   ++calls;requests.push({url,options});
   if(fetchImpl)return fetchImpl(url,options);
   const body=JSON.parse(options.body);const received=JSON.parse(style==='chat'?body.messages[1].content:body.input);
   const m=JSON.stringify(modify(matrix(received.id)));
   const out=style==='chat'?{model:'fixture-wire-1',choices:[{message:{role:'assistant',content:m},finish_reason:'stop'}]}:
     {id:'mock-response-1',status:'completed',model:'fixture-wire-1',output:[{type:'reasoning',summary:[{text:'IGNORE-FAKE-PRIVATE-REASONING'}]},{type:'message',role:'assistant',content:[{type:'output_text',text:m}]}]};
   return response(rawModify(out));
 }});
 return {...a,calls:()=>calls,requests:()=>requests};
}
test('offline and unconfigured fail closed, no network request',async()=>{
 const a=adapter({customEnv:{RETEST_MODEL_LIVE_ACK:''}});assert.equal(a.health().configured,false);
 const out=await a.extract(input);assert.equal(out.httpStatus,503);assert.equal(out.release,false);assert.equal(a.calls(),0);
});
test('explicit input and no caller-controlled endpoint/key/model',async()=>{
 const a=adapter();
 for(const invalid of [{text},{...input,syntheticConfirmed:false},{...input,endpoint:'https://bad.example'},{...input,model:'x'},{...input,key:'x'},{...input,text:'x'.repeat(6001)},{...input,text:' '}])
   assert.equal((await a.extract(invalid)).httpStatus,400);
 assert.equal(a.calls(),0);
});
test('server config rejects unsafe endpoints/credentials and wrong protocol path',()=>{
 for(const customEnv of [{RETEST_MODEL_ENDPOINT:'http://public.invalid/v1/responses'},{RETEST_MODEL_ENDPOINT:'https://x:y@configured.invalid/v1/responses'},{RETEST_MODEL_ENDPOINT:'https://configured.invalid/v1/responses?k=secret'},{RETEST_MODEL_ENDPOINT:'https://configured.invalid/v1/chat/completions'},{RETEST_MODEL_API_KEY:''},{RETEST_MODEL_API_KEY:'x\r\nX:Y'}])
  assert.equal(adapter({customEnv}).health().configured,false);
 assert.equal(adapter({customEnv:{RETEST_MODEL_ENDPOINT:'http://127.0.0.1:8000/v1/responses',RETEST_MODEL_API_KEY:''}}).health().configured,true);
});
test('Responses protocol returns model claim plus unconfirmed matrix; no final action and no secrets/reasoning',async()=>{
 const a=adapter(),out=await a.extract(input);
 assert.equal(out.ok,true);assert.equal(out.release,false);assert.equal(out.reviewRequired,true);
 assert.equal(out.signature,null);assert.equal(a.calls(),1);assert.equal(out.inspection.initial.reference.id,'C88');
 assert.equal(out.model.providerReportedModel,'fixture-wire-1');assert.equal(out.model.providerIdentityVerified,false);
 assert.equal(out.inspection.metadata.serverAttestation.mode,'live');assert.equal(a.attestImport(out.import).mode,'live');
 const request=a.requests()[0].options;assert.equal(request.redirect,'error'); assert.equal(JSON.parse(request.body).stream,false);
 assert.ok(!request.body.includes('PUBLIC-R1-F18')&&!request.body.includes('G24')); 
 const rendered=JSON.stringify(out);assert.ok(!rendered.includes('mock-key-NOT-real')&&!rendered.includes('IGNORE-FAKE-PRIVATE-REASONING'));
 // Session proof is source and business bound; canonical order doesn't matter but changes do.
 const fake=structuredClone(out.import);fake.item.text+='!';
 assert.equal(a.attestImport(fake).mode,'unverified-import');
 const changed=structuredClone(out.import);changed.receipt.business_output+=' ';
 assert.equal(a.attestImport(changed).mode,'unverified-import');
 assert.equal(adapter().attestImport(out.import).mode,'unverified-import');
 assert.equal(a.attestImport(AI.demo('matrix')).mode,'unverified-import');
});
test('Chat Completions protocol on the same contract (mock)',async()=>{
 const a=adapter({style:'chat'});const out=await a.extract(input);
 assert.equal(out.ok,true);assert.equal(out.model.apiStyle,'chat');assert.equal(a.calls(),1);
 assert.equal(JSON.parse(a.requests()[0].options.body).messages[0].role,'system');
});
test('quote fabrication, wrong ID, conflicting route, extra fields never form a card',async()=>{
 for(const modify of [m=>({...m,id:'WRONG'}),m=>({...m,unknown:true}),m=>({...m,reference:{...m.reference,quote:'made-up'}}),m=>({...m,reference_original:{id:'C88',channel:'B',state:'missing',quote:m.reference_original.quote}}),m=>({...m,backup:{...m.backup,state:'conflict'}}),m=>({...m,reference:{...m.reference,id:null,quote:null,state:'unknown'}})]){
   const a=adapter({modify});const out=await a.extract(input);assert.equal(out.httpStatus,422);assert.equal(out.release,false);assert.equal(out.board.reference,null);assert.equal(a.calls(),1);
 }
});
test('provider response rejection does not retry or silently use demo',async()=>{
 const cases=[
  {fetchImpl:()=>new Response('do not leak fake-provider-detail',{status:401})},
  {fetchImpl:()=>new Response('not json',{headers:{'content-type':'application/json'}})},
  {fetchImpl:()=>new Response('data: stream',{headers:{'content-type':'text/event-stream'}})},
  {fetchImpl:()=>new Response('x'.repeat(132000),{headers:{'content-type':'application/json'}})},
  {rawModify:v=>({...v,status:'incomplete'})},
  {rawModify:v=>({...v,output:[{type:'reasoning',content:[{text:'fake'}]}]})},
  {rawModify:v=>({...v,output:[{type:'message',role:'assistant',content:[{type:'output_text',text:'prose not valid matrix'}]}]})}
 ];
 for(const opts of cases){
  const a=adapter(opts),out=await a.extract(input);assert.equal(out.ok,false);assert.equal(out.release,false);assert.equal(out.board.reference,null);
  assert.equal(a.calls(),1);assert.ok(!JSON.stringify(out).includes('fake-provider-detail'));
 }
});
test('timeout fails closed, exactly one attempted call',async()=>{
 const a=adapter({timeoutMs:25,fetchImpl:(url,opt)=>new Promise((resolve,reject)=>opt.signal.addEventListener('abort',()=>reject(new Error('test aborted')),{once:true}))});
 const out=await a.extract(input);assert.equal(out.errorCode,'MODEL_TIMEOUT');assert.equal(out.board.reference,null);assert.equal(a.calls(),1);
});
test('protocol fixture -> actual original rule and R1 mapping, never release',async()=>{
 const a=adapter(),out=await a.extract(input);assert.ok(out.ok);
 const data={import:out.import,reviews:{},fixture:'healthy',board_revision:'R1'};
 let result=AI.evaluate(data,service.run);assert.equal(result.draft.decision,'ask');assert.equal(result.board.reference,null);
 for(const k of out.inspection.fields)data.reviews[k]={checked:true,value:out.inspection.initial[k]};
 result=AI.evaluate(data,service.run);assert.equal(result.draft.decision,'ask');assert.equal(result.board.reference,null);
 data.reviews.referenceTest.missingConfirmation='explicit_not_done';
 result=AI.evaluate(data,service.run);assert.equal(result.draft.decision,'ask');assert.equal(result.board.reference,null);
 data.reviews.sampleTest.atMeasurementCurrent=true;
 data.reviews.sampleTest.supplement={text:q.backup+q.cross,locator:'synthetic://testing/temporal-original'};
 result=AI.evaluate(data,service.run);
 assert.equal(result.draft.decision,'suggest');assert.equal(result.draft.actions.length,1);
 assert.equal(result.draft.actions[0].id,'C88');assert.equal(result.draft.actions[0].channel,'A');
 assert.ok(result.board.reference);assert.equal(result.release,false);assert.equal(result.signature,null);
 data.board_revision='R2';result=AI.evaluate(data,service.run);assert.equal(result.board.reference,null);
});
test('per-process one in-flight request and bounded attempted dispatches; prechecks never count',async()=>{
 let resolveFirst; const first=new Promise(resolve=>{resolveFirst=resolve;});
 const a=adapter({customEnv:{RETEST_MODEL_MAX_ATTEMPTS:'2'},fetchImpl:()=>a.calls()===1?first:new Response('provider failed',{status:503})});
 assert.equal(a.health().attemptsRemaining,2);
 assert.equal((await a.extract({text,syntheticConfirmed:false})).httpStatus,400);
 assert.equal(a.health().attemptsUsed,0);
 const pending=a.extract(input);
 assert.equal(a.health().inFlight,true);assert.equal(a.health().attemptsUsed,1);
 const busy=await a.extract(input);assert.equal(busy.errorCode,'MODEL_BUSY'); assert.equal(a.calls(),1);
 resolveFirst(new Response('provider failed',{status:503}));
 assert.equal((await pending).ok,false);assert.equal(a.health().inFlight,false);
 assert.equal(a.health().attemptsRemaining,1);
 assert.equal((await a.extract(input)).errorCode,'PROVIDER_HTTP_ERROR');
 const exhausted=await a.extract(input);assert.equal(exhausted.errorCode,'ATTEMPT_BUDGET_EXHAUSTED');
 assert.equal(a.calls(),2);assert.equal(a.health().attemptsRemaining,0); assert.equal(exhausted.board.reference,null);
 assert.equal(adapter().health().maxAttempts,3);
 for(const value of ['0','21','x','1.5','003'])assert.equal(adapter({customEnv:{RETEST_MODEL_MAX_ATTEMPTS:value}}).health().configured,false);
});
