'use strict';
const H=require('../jarvis_first/workbench/host.cjs'),fs=require('node:fs'),a=require('node:assert/strict');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const criteria=read('sealed/criteria.json');
criteria.N0=['A29','A','yes','Y74','yes','missing','done','suggest','A29','B'];
for(const [key,[id,ori,qual,ref,normal,cross,back,decision,target,route]] of Object.entries(criteria)){
 const folder='cases/'+key+'/',p=read(folder+'pending.json'),item=read(folder+'item.json'),facts=read(folder+'facts.json');
 const {inspection}=H.validatePending(p);a.deepEqual(inspection.source,item);a.deepEqual(inspection,p.inspection);
 a.deepEqual(JSON.parse(p.import.receipt.business_output),facts);
 const alt=ori==='A'?'B':'A',expected=[[id,ori,null],[null,alt,qual],[ref,null,normal],[id,alt,cross],[ref,ori,back]];
 ['initial','backup','reference','cross','reference_original'].forEach((k,i)=>{
   const f=facts[k];a.deepEqual([f.id??null,f.channel??null,f.state??null],expected[i]);a.ok(f.quote&&item.text.includes(f.quote));
 });
 const reviews=Object.fromEntries(inspection.fields.map(k=>[k,{checked:true,value:inspection.initial[k]}]));
 for(const k of ['sampleTest','referenceTest'])reviews[k].missingConfirmation=reviews[k].value.state==='missing'?'explicit_not_done':'unselected';
 if(cross==='done'){
   a.equal(H.reviewScore(p,reviews).draft.decision,'ask');
   reviews.sampleTest.atMeasurementCurrent=true;reviews.sampleTest.supplement={text:item.text,locator:'synthetic://'+item.id+'/full-handoff'};
 }
 const r=H.simulatedReview(p,reviews).simulatedResult;
 a.equal(r.draft.decision,decision);a.equal(r.release,false);a.equal(r.signature,null);
 a.deepEqual(r.draft.actions.map(v=>[v.id,v.channel]),route?[[target,route]]:[]);
 if(route){
   a.deepEqual(r.board.reference.probe_names,[route+'1',route+'2']);
   a.deepEqual(r.board.reference.sample_connector_pins,route==='A'?['J1.1','J1.2']:['J2.1','J2.2']);
   for(const o of [{board_revision:'R2'},{fixture:'missing-B2'}]){
     const b=H.reviewScore(p,reviews,o).board;
     a.equal(b.reference,null);a.equal(b.release,false);console.log(key,o,b.reason);
   }
 }else a.equal(r.board.reference,null);
 console.log(key,decision,r.draft.actions.map(v=>v.id+'->'+v.channel),r.board.reference?.probe_names??null);
}
