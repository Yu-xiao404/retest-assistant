'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const H=require('../jarvis_first/workbench/host.cjs');
const q=['A18 在 B 路初测偏高。','A 路独立实测正常。','参考件 F23 独立实测正常。','A18 未在 A 路复测。','F23 在 B 路已测。'];
function make(i=-1,s=''){
 const list=[...q];if(i>=0)list[i]=s;
 const id='QA-example';
 return H.draft({id,text:list.join('')},{id,initial:{id:'A18',channel:'B',quote:list[0]},backup:{channel:'A',state:'yes',quote:list[1]},reference:{id:'F23',state:'yes',quote:list[2]},cross:{id:'A18',channel:'A',state:'missing',quote:list[3]},reference_original:{id:'F23',channel:'B',state:'done',quote:list[4]}});
}
test('exact item, not the prefix of another part',()=>a.equal(make(3,'A180 未在 A 路复测。').status,'blocked-needs-clarification'));
test('channel cannot be inside part identifier',()=>a.equal(make(3,'A18 未在 B 路复测。').status,'blocked-needs-clarification'));
test('draft with injected actions must not be admitted',()=>a.throws(()=>H.validatePending({...make(),actions:[{id:'other'}]})));
test('draft board must not assert release',()=>a.throws(()=>H.validatePending({...make(),board:{reference:null,release:true}})));
test('cannot upgrade provenance',()=>{let p=make();p.import.receipt.providerIdentityVerified=true;a.throws(()=>H.validatePending(p));});
test('A route from R1, wrong revision and altered board withheld',()=>{
 const p=make(),reviews=Object.fromEntries(p.inspection.fields.map(k=>[k,{checked:true,value:p.inspection.initial[k]}]));
 reviews.sampleTest.missingConfirmation='explicit_not_done';
 const run=opt=>H.reviewScore(p,reviews,opt);
 a.deepEqual(run().board.reference.probe_names,['A1','A2']);
 for(const opt of [{board_revision:'R2'},{fixture:'missing-B2'}])a.equal(run(opt).board.reference,null);
});
