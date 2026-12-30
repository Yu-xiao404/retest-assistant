
const fs=require('fs'),p=require('path'),crypto=require('crypto');
const MATRIX=require('./matrix-bridge.cjs'); const fields=['anomaly','backup','reference','sampleTest','referenceTest'];
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const file=p.join(__dirname,'public-development.json');
function demo(which){return which==='matrix'?MATRIX.canonical():JSON.parse(fs.readFileSync(file,'utf8'));}
// Identifiers and route letters must appear as separate tokens in the cited sentence.
function token(text,x){
 return typeof x==='string' && /^[A-Za-z0-9_-]{1,80}$/.test(x) && text.split(/[^A-Za-z0-9_-]+/).includes(x);
}
function binding(key,v,d){
 if(!v||typeof v.quote!=='string'||!v.quote.trim())return false;
 const literal=(x)=>token(v.quote,x);
 if(key==='anomaly')return /^[A-Za-z0-9_-]+$/.test(v.id)&&['A','B'].includes(v.channel)&&literal(v.id)&&literal(v.channel);
 if(key==='backup')return ['A','B'].includes(v.channel)&&['yes','no','unknown'].includes(v.eligible)&&literal(v.channel);
 if(key==='reference')return /^[A-Za-z0-9_-]+$/.test(v.id)&&['yes','no','unknown'].includes(v.normal)&&literal(v.id);
 if(key==='sampleTest'||key==='referenceTest')return ['A','B'].includes(v.channel)&&['done','missing','unknown'].includes(v.state)&&literal(v.id)&&literal(v.channel);
 return false;
}
function consistency(d){
 return d.anomaly.id!==d.reference.id&&d.backup.channel===(d.anomaly.channel==='A'?'B':'A')&&d.sampleTest.id===d.anomaly.id&&d.sampleTest.channel===d.backup.channel&&d.referenceTest.id===d.reference.id&&d.referenceTest.channel===d.anomaly.channel;
}
function inspect(payload){
 const src=payload.item, receipt=payload.receipt;
 if(!src||typeof src.text!=='string'||typeof src.id!=='string'||!receipt||receipt.status!=='completed'||typeof receipt.business_output!=='string')throw Error('invalid AI draft');
 let raw;try{raw=JSON.parse(receipt.business_output);}catch{throw Error('business output is not a JSON object; reasoning/prose refused');}
 const matrix=raw.initial?MATRIX.bridge(payload,raw):null; if(matrix)raw=matrix.converted; if(raw.id!==src.id||!Array.isArray(raw.ambiguity)||raw.ambiguity.length)throw Error('unresolved ambiguity or mismatched source ID');
 const d={};for(const k of fields){
   const v=raw[k];if(!binding(k,v)||!src.text.includes(v.quote))throw Error('missing exact source quote or ID/channel mismatch: '+k);
   const allowed={anomaly:['id','channel','quote'],backup:['channel','eligible','quote'],reference:['id','normal','quote'],sampleTest:['id','channel','state','quote'],referenceTest:['id','channel','state','quote']}; d[k]=Object.fromEntries(allowed[k].map(a=>[a,v[a]]));
 }
 if(!consistency(d))throw Error('inconsistent identity or route');
 const metadata={recordId:src.id,providerReportedModels:receipt.returned_model_identifiers||[],actualRequestModel:receipt.network?.actual_request_model??null,requestEcho:receipt.requested_model_echo??null,inputSha:receipt.input_sha256??null,businessSha256:sha(receipt.business_output),sourceSha256:sha(src.text),providerIdentityVerified:false,provenance:matrix?matrix.receipt.origin:'importer-supplied or local replay; provider identifier not authentication'};
 const initial={...d};
 return {source:src,metadata,initial,fields:[...fields],matrix:matrix?.matrix||null,temporalEvidence:matrix?.temporal||null,replayReceipt:matrix?.receipt||null,release:false,reviewRequired:true,signature:null};
}
function evaluate(payload,manualRun){
 let draft=inspect(payload.import);
 if(payload.disputed===true)return {scope:'synthetic AI review; no release',generatedAt:new Date().toISOString(),audit:{model:draft.metadata,source:draft.source,initial:draft.initial,operatorDisputed:true,signature:null},draft:{decision:'ask',actions:[],questions:['Operator reports suggestion conflicts with source. Clarify and recheck; do not dispatch.']},board:{reference:null,release:false,reason:'operator-disputed'},release:false,reviewRequired:true,signature:null};
 const review=payload.reviews||{};
 const final={},diff=[],issues=[];
 for(const k of fields){
   const prior=draft.initial[k],r=review[k];
   if(!r||r.checked!==true||!r.value){issues.push('Review required: '+k);continue;}
   const v=Object.fromEntries(Object.keys(prior).map(a=>[a,r.value[a]]));
   const changed=JSON.stringify(Object.keys(prior).sort().map(x=>prior[x]))!==JSON.stringify(Object.keys(prior).sort().map(x=>v[x]));
   if(changed){
     const conservative=(k==='backup'&&v.eligible==='unknown'&&v.channel===prior.channel)||(k==='sampleTest'||k==='referenceTest')&&v.state==='unknown'&&v.id===prior.id&&v.channel===prior.channel||(k==='reference'&&v.normal==='unknown'&&v.id===prior.id);
     if(!conservative){
       const extra=r.supplement;
       if(!extra||typeof extra.text!=='string'||typeof extra.locator!=='string'||!extra.locator.trim()||!extra.text.includes(v.quote)||!binding(k,v)||v.quote===prior.quote){
         issues.push('Changed known fact needs a distinct supporting quote and source locator: '+k);continue;
       }
     }else if(!binding(k,v)||!draft.source.text.includes(v.quote)){issues.push('Invalid downgrade source quote: '+k);continue;}
     diff.push({field:k,before:prior,after:v,supplement:r.supplement||null});
   }else if(!binding(k,v)||!draft.source.text.includes(v.quote)){issues.push('Invalid source quote: '+k);continue;}
   final[k]=v;
 }
 if(Object.keys(final).length===fields.length&&!consistency(final))issues.push('Final identities or routes conflict.');
 const audit={model:draft.metadata,source:draft.source,initial:draft.initial,final,differences:diff,reviewedFields:Object.keys(final),matrix:draft.matrix,replayReceipt:draft.replayReceipt,operatorAttestationsOnly:true,missingSelections:Object.fromEntries(['sampleTest','referenceTest'].map(k=>[k,review[k]?.missingConfirmation||'unselected'])),signature:null};
 if(issues.length)return {scope:'synthetic AI review; no release',generatedAt:new Date().toISOString(),audit,draft:{decision:'ask',actions:[],questions:issues},board:{reference:null,release:false,reason:'review-incomplete-or-inconsistent'},release:false,reviewRequired:true,signature:null};
 const missingGate={};for(const k of ['sampleTest','referenceTest']){const selected=review[k].missingConfirmation||'unselected';missingGate[k]={modelOrFinalState:final[k].state,selection:selected,quote:final[k].quote,explicitlyConfirmed:final[k].state==='missing'&&selected==='explicit_not_done'};}audit.missingConfirmations=missingGate; const x={header:{sample:final.anomaly.id,ref:final.reference.id,origin:final.anomaly.channel,referenceNormal:final.reference.normal==='yes',identityConfirmed:true},
 form:{qualification:final.backup.eligible==='yes'?'valid':'unknown',sample:missingGate.sampleTest.explicitlyConfirmed?'pending':final.sampleTest.state==='done'?'done_unverified':'unknown',reference:missingGate.referenceTest.explicitlyConfirmed?'pending':final.referenceTest.state==='done'?'done':'unknown',source:'synthetic://'+draft.source.id},
 fixture:payload.fixture,board_revision:payload.board_revision};
 // Model's "done" cannot prove qualification at measurement; explicit separate review assertion is necessary.
 if(final.sampleTest.state==='done'&&review.sampleTest.atMeasurementCurrent===true){const extra=review.sampleTest.supplement;if(draft.temporalEvidence&&review.sampleTest.temporalOriginalConfirmed===true&&final.sampleTest.quote===draft.initial.sampleTest.quote&&final.backup.quote===draft.initial.backup.quote&&final.backup.eligible==='yes'&&x.form.qualification==='valid'){x.form.sample='done_valid_current';audit.measurementQualificationAttestation={source:draft.temporalEvidence,operatorAssertionOnly:true};}else if(extra&&typeof extra.text==='string'&&typeof extra.locator==='string'&&extra.locator.trim()&&token(extra.text,final.sampleTest.id)&&token(extra.text,final.sampleTest.channel)&&x.form.qualification==='valid'){x.form.sample='done_valid_current';audit.measurementQualificationAttestation={source:extra,operatorAssertionOnly:true};}}
 const result=manualRun(x);const specifics=[];for(const k of ['sampleTest','referenceTest']){if(final[k].state==='unknown'||(final[k].state==='missing'&&!missingGate[k].explicitlyConfirmed))specifics.push('Confirm whether '+final[k].id+' on channel '+final[k].channel+' was explicitly not done this round, actually completed, or still unknown; a plan/no record is not proof of omission.');}if(specifics.length){result.draft.questions=result.draft.questions.filter(q=>!q.startsWith('Was the abnormal sample tested')&&!q.startsWith('Was the known-normal reference actually tested'));result.draft.questions.push(...specifics);result.draft.decision='ask';result.draft.actions=[];result.board={reference:null,release:false,reason:'completion-state-not-independently-confirmed'};}return {...result,audit,signature:null,release:false,reviewRequired:true};
}
module.exports={demo,inspect,evaluate};







