'use strict';
// Exactly one synthetic request through the actual mobile HTTP server, never a fixture.
// Never prints secrets, endpoint, or session verification material. No human operator is impersonated.
const {server}=require('../mobile/server.cjs');
const {randomBytes,createHash}=require('node:crypto');
const allow=process.argv[2]==='--one-live-call';
const digest=x=>createHash('sha256').update(x).digest('hex');
(async()=>{
 await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok)});
 const base='http://127.0.0.1:'+server.address().port;
 const post=async(route,obj)=>{const r=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(obj)});return {status:r.status,data:await r.json()}};
 const report={schema:'one-live-call/v1',started:new Date().toISOString(),test:'randomized public smoke, not independent blind test',mode:'no upstream call yet',actualHumanVerification:false,physicalMeasurement:false,release:false};
 try{
   const h=await(await fetch(base+'/live/health')).json();
   report.configured=h.configured;report.configuredModel=h.model??null;report.apiStyle=h.apiStyle??null;
   if(!allow||!h.configured){report.result=!allow?'PREFLIGHT_ONLY':'UNCONFIGURED_NO_CALL';if(allow)process.exitCode=2;return}
   const suffix=randomBytes(3).toString('hex').toUpperCase(), sample='S'+suffix,ref='G'+suffix;
   const text='以下是虚构低压练习记录：'+sample+' 在 B 路初测偏低。A 路用标准负载确认正常，此后至本轮结束未换线。参考件 '+ref+' 本轮已独立实测正常。'+sample+' 已在确认合格的 A 路完成本轮交叉复测。'+ref+' 明确尚未在 B 路复测。';
   report.publicSyntheticSource=text;report.sourceSha256=digest(text);report.mode='live route requested once; no retry';
   const x=await post('/live/extract',{text,syntheticConfirmed:true});
   report.httpStatus=x.status;report.model=x.data.model??null;
   if(!x.data.ok){report.result=x.data.errorCode||'NO_REVIEWABLE_RESPONSE';report.next='No automatic retry. Preserve first outcome.';process.exitCode=3;return}
   const draft=x.data.inspection.initial, receipt=x.data.import.receipt;
   report.modelBusinessOutput=JSON.parse(receipt.business_output);
   report.serverEvidence={sourceSha256:receipt.source_sha256,requestSha256:receipt.input_sha256,responseSha256:receipt.response_sha256,requestModel:receipt.network.actual_request_model,providerReported:receipt.returned_model_identifiers,http:receipt.network.http_status,elapsedSec:receipt.elapsed_wall_s,providerIdentityVerified:false};
   const match=draft.anomaly.id===sample&&draft.anomaly.channel==='B'&&draft.backup.channel==='A'&&draft.backup.eligible==='yes'&&draft.reference.id===ref&&draft.reference.normal==='yes'&&draft.sampleTest.id===sample&&draft.sampleTest.channel==='A'&&draft.sampleTest.state==='done'&&draft.referenceTest.id===ref&&draft.referenceTest.channel==='B'&&draft.referenceTest.state==='missing';
   report.modelEvidenceMatches=match;
   if(!match){report.result='REAL_RESPONSE_SEMANTIC_MISMATCH';process.exitCode=4;return}
   const empty=await post('/live/review',{import:x.data.import,reviews:{}});
   const reviews=Object.fromEntries(Object.entries(draft).map(([key,value])=>[key,{checked:true,value,supplement:{}}]));
   reviews.referenceTest.missingConfirmation='explicit_not_done';reviews.sampleTest.atMeasurementCurrent=true;reviews.sampleTest.supplement={text,locator:'public-smoke:synthetic-active-round'};
   const ticket=await post('/live/ticket',{import:x.data.import,reviews});
   const t=ticket.data,a=t.draft?.actions||[],b=t.board?.reference;
   report.reviewSimulation={label:'test harness simulates human checking explicit source; not a real operator',incompleteGivesNoPoints:empty.data.board?.reference===null,decision:t.draft?.decision??null,actions:a,points:b?.probe_names??null,terminals:b?.sample_connector_pins??null,receiptState:t.receiptState??null,signature:t.signature??null,release:t.release??null};
   const pass=report.reviewSimulation.incompleteGivesNoPoints&&t.draft?.decision==='suggest'&&a.length===1&&a[0].id===ref&&a[0].channel==='B'&&JSON.stringify(b?.probe_names)===JSON.stringify(['B1','B2'])&&t.receiptState==='generated'&&t.signature===null&&t.release===false;
   report.result=pass?'ONE_LIVE_SMOKE_PASSED':'REAL_RESPONSE_DOWNSTREAM_MISMATCH';if(!pass)process.exitCode=5;
 }catch{report.result='RUNTIME_FAILURE_NO_CLAIM';process.exitCode=6}
 finally{report.finished=new Date().toISOString();console.log(JSON.stringify(report,null,2));server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error('Cannot start private loopback test');process.exitCode=1});
