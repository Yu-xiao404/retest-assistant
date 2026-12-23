'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),p=require('node:path');
const g=require('./preflight.cjs');
const t=fs.mkdtempSync(p.join(os.tmpdir(),'retest-gate-selftest-')); const root=p.join(t,'repo'),run=p.join(t,'run');
function put(file,value){fs.mkdirSync(p.dirname(file),{recursive:true});fs.writeFileSync(file,typeof value==='string'?value:JSON.stringify(value));}
put(p.join(root,'gate/target.json'),{schema:1,project:g.project,goal:g.goal,mainLane:g.main});
for(const f of ['gate/preflight.cjs','.agents/skills/retest-review/SKILL.md','jarvis_first/workbench/host.cjs','jarvis_first/workbench/ai-review.cjs','jarvis_first/workbench/server.cjs','jarvis_first/workbench/lookup.py','jarvis_first/workbench/matrix-bridge.cjs','jarvis_first/workbench/matrix-development.json','jarvis_first/workbench/model-adapter.cjs','jarvis_first/comparison/tool.cjs','candidate1/receipt-audit/receipt-fork.cjs','candidate1/board-reference/board_reference.py','candidate1/board-reference/PROVENANCE.json','candidate1/board-reference/retest-v0.6.zip'])put(p.join(root,f),'test only');
const current=g.loadRoot(root),host={provider:'OpenAI',product:'Codex',model:'fixture-not-real',context:'gate-unit-test-not-actual-host',runtime:'native-host'};
function artifact(file,value){const q=p.join(run,file);put(q,value);return {file,sha256:g.sha(fs.readFileSync(q))};}
const main={project:g.project,goal:g.goal,build:current.build,host,lane:g.main,signature:null,release:false};
const item={id:'UNIT-A',text:'Only synthetic gate unit test; not a model result.'};
const business=JSON.stringify({id:item.id});
const orig=artifact('original.json',item),facts=artifact('facts.json',{id:item.id}),raw=artifact('draft.json',{schema:'retest-host-draft-v1',status:'pending-review',ticketIssued:false,release:false,signature:null,reviewRequired:true,board:{reference:null},import:{item,receipt:{provenance:'host-agent-supplied',providerIdentityVerified:false,source_sha256:g.sha(item.text),input_sha256:g.sha(JSON.stringify(item)),business_sha256:g.sha(business),business_output:business}},inspection:{}});
const first={...main,attempt:1,fresh:true,independent:true,outcome:'pass',observation:'unit-test fixture, no real host observed',caseId:item.id,textSha256:g.sha(Buffer.from(item.text)),artifacts:{input:orig,raw,facts}};
const record=artifact('first.json',first),second=artifact('second.json',{id:'UNIT-B',text:'Another synthetic gate check.'});
function gate(x){const file=p.join(run,'manifest.json');put(file,x);return g.admit(current,file);}
test('project fingerprint, no Qwen/key dependency',()=>a.equal(g.loadRoot(root).build,current.build));
test('wrong target fails',()=>{a.throws(()=>gate({...main,goal:'diagnose-root-cause',phase:'single',input:orig,fresh:true,independent:true,attempt:1}),/wrong project/);});
test('first single admits one attempt, not a pass',()=>{const r=gate({...main,phase:'single',input:orig,fresh:true,independent:true,attempt:1});a.equal(r.maxAttempts,1);a.equal(r.mainLaneExpansionAdmission,false);});
test('same host/frozen source fixture admits expand only by artifact consistency',()=>a.equal(gate({...main,phase:'expand',first:record,nextInputs:[second]}).mainLaneExpansionAdmission,true));
test('wrong model or context is rejected',()=>{a.throws(()=>gate({...main,host:{...host,model:'other'},phase:'expand',first:record,nextInputs:[second]}),/same lane/);a.throws(()=>gate({...main,host:{...host,context:'other'},phase:'expand',first:record,nextInputs:[second]}),/same lane/);});
test('old first item or duplicate next rejected',()=>{a.throws(()=>gate({...main,phase:'expand',first:record,nextInputs:[orig]}),/repeated old/);a.throws(()=>gate({...main,phase:'expand',first:record,nextInputs:[second,second]}),/repeated old/);});
test('unverified gateway not native host; Qwen separate no block',()=>{a.throws(()=>gate({...main,host:{...host,runtime:'gateway'},phase:'single'}),/actual native/);a.equal(gate({...main,lane:'local-qwen',phase:'development'}).mainLaneExpansionAdmission,false);a.equal(gate({...main,lane:'protocol-mock',phase:'development'}).mainLaneExpansionAdmission,false);});
test('forged signature or release denied',()=>{a.throws(()=>gate({...main,signature:'fake test human',phase:'single'}),/never releases/);a.throws(()=>gate({...main,release:true,phase:'single'}),/never releases/);});
test('missing and changed artifacts denied',()=>{a.throws(()=>gate({...main,phase:'expand',first:{...record,sha256:'a'.repeat(64)},nextInputs:[second]}),/checksum mismatch/);a.throws(()=>gate({...main,phase:'single',input:{file:'../outside',sha256:'a'.repeat(64)},fresh:true,independent:true,attempt:1}),/run directory/);});
test('first explicit failure preserves evidence, blocks batch but permits targeted diagnosis',()=>{const r=artifact('failure.json',{...first,outcome:'fail',failureReason:'fixture: no usable response',artifacts:{input:orig,raw}});a.throws(()=>gate({...main,phase:'expand',first:r,nextInputs:[second]}),/first failed/);a.equal(gate({...main,phase:'diagnostic',first:r,diagnosis:'inspect failure contract'}).mainLaneExpansionAdmission,false);});
test('old or replayed first metadata cannot unlock expand',()=>{const r=artifact('old.json',{...first,fresh:false});a.throws(()=>gate({...main,phase:'expand',first:r,nextInputs:[second]}),/first attempt/);});
test('self-test fake point output cannot be host pass',()=>{const r=artifact('bad.json',{...first,artifacts:{...first.artifacts,raw:artifact('bad-draft.json',{...JSON.parse(fs.readFileSync(p.join(run,raw.file))),board:{reference:{points:['B1','B2']}}})}});a.throws(()=>gate({...main,phase:'expand',first:r,nextInputs:[second]}),/pending unconfirmed/);});
test.after(()=>fs.rmSync(t,{recursive:true,force:true})); 
