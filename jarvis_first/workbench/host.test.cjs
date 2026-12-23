'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const H=require('./host.cjs');
const item={id:'dev-unseen-17',text:'虚构教育记录：Q410在B初测偏高。A经标准负载验证正常，未改线。Q410已在A实测。参考件Z28独立正常。Z28本轮明确没有在B实测。'};
const facts={id:item.id,initial:{id:'Q410',channel:'B',quote:'Q410在B初测偏高。'},backup:{channel:'A',state:'yes',quote:'A经标准负载验证正常，未改线。'},reference:{id:'Z28',state:'yes',quote:'参考件Z28独立正常。'},cross:{id:'Q410',channel:'A',state:'done',quote:'Q410已在A实测。'},reference_original:{id:'Z28',channel:'B',state:'missing',quote:'Z28本轮明确没有在B实测。'}};
test('draft only, original source and matrix preserved, no ticket or point',()=>{
 const p=H.draft(item,facts);assert.equal(p.status,'pending-review');assert.equal(p.board.reference,null);assert.equal(p.ticketIssued,false);assert.equal(p.signature,null);assert.equal(p.inspection.initial.anomaly.id,'Q410');assert.equal(H.validatePending(p).inspection.source.text,item.text);
});
test('hallucination source quote, conflict, mismatch block',()=>{
 const fake=structuredClone(facts);fake.cross.quote='不存在的证据';assert.equal(H.draft(item,fake).status,'blocked-invalid-facts');
 const ambiguous=structuredClone(facts);ambiguous.backup.state='conflict';assert.equal(H.draft(item,ambiguous).status,'blocked-needs-clarification');
 const mismatch=structuredClone(facts);mismatch.id='wrong';assert.equal(H.draft(item,mismatch).status,'blocked-invalid-facts');
});
test('pending integrity mismatch cannot evaluate; inspection recomputed',()=>{
 const p=H.draft(item,facts), mod=structuredClone(p);mod.import.item.text+='更多词';
 assert.throws(()=>H.validatePending(mod));const flag=structuredClone(p);flag.reviewRequired=false;assert.throws(()=>H.validatePending(flag));const id=structuredClone(p);id.import.item.id='other';assert.throws(()=>H.validatePending(id));p.inspection.initial.anomaly.id='tampered';assert.equal(H.validatePending(p).inspection.initial.anomaly.id,'Q410');
});
test('simulation requires actual original guardrails; R1 map only after simulated all gates',()=>{
 const p=H.draft(item,facts);const no=H.simulatedReview(p,{});assert.equal(no.simulationOnly,true);assert.equal(no.operatorConfirmed,false);assert.equal(no.simulatedResult.board.reference,null);
 const reviews=Object.fromEntries(p.inspection.fields.map(k=>[k,{checked:true,value:p.inspection.initial[k]}]));
 let a=H.simulatedReview(p,reviews);assert.equal(a.simulatedResult.board.reference,null);
 reviews.referenceTest.missingConfirmation='explicit_not_done';reviews.sampleTest.atMeasurementCurrent=true;reviews.sampleTest.supplement={text:'A经标准负载验证正常，未改线。Q410已在A实测。',locator:'synthetic://dev/qualification'};
 a=H.simulatedReview(p,reviews);assert.equal(a.simulatedResult.draft.actions[0].id,'Z28');assert.equal(a.simulatedResult.draft.actions[0].channel,'B');assert.ok(a.simulatedResult.board.reference);assert.equal(a.release,false);assert.equal(a.ticketIssued,false);
 assert.equal(H.reviewScore(p,reviews,{board_revision:'R2'}).board.reference,null);
});
test('no real issue or signing CLI',()=>assert.throws(()=>H.command(['sign','--draft','p.json','--out','x.json'])));
