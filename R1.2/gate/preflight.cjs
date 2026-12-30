#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{isDeepStrictEqual}=require('node:util');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const ok=(x,m)=>{if(!x)throw Error(m);};
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const project='retest-ab-r1',goal='find-missing-cross-retest',main='openai-native-host';
const lanes=new Set([main,'development-tool','external-api','local-qwen','protocol-mock','manual-simulated','ui-automation','human-study','physical-measurement']);
const critical=['gate/target.json','gate/preflight.cjs','gate/seal_run.py','mobile/open-result.cjs','mobile/host-review.cjs','mobile/host-review.html','mobile/host-review.js','mobile/blocked-review.cjs','.agents/skills/retest-review/SKILL.md','jarvis_first/workbench/host.cjs','jarvis_first/workbench/ai-review.cjs','jarvis_first/workbench/server.cjs','jarvis_first/workbench/lookup.py','jarvis_first/workbench/matrix-bridge.cjs','jarvis_first/workbench/matrix-development.json','jarvis_first/workbench/model-adapter.cjs','jarvis_first/comparison/tool.cjs','candidate1/receipt-audit/receipt-fork.cjs','candidate1/board-reference/board_reference.py','candidate1/board-reference/PROVENANCE.json','candidate1/board-reference/retest-v0.6.zip'];
function loadRoot(root){
 const t=read(path.join(root,'gate/target.json'));
 ok(t.project===project&&t.goal===goal&&t.mainLane===main,'wrong project or goal: this gate is only for R1 missing-cross-retest');
 const hashes=Object.fromEntries(critical.map(f=>{const p=path.join(root,f);ok(fs.statSync(p).isFile(),'missing source: '+f);return[f,sha(fs.readFileSync(p))];}));
 return {project,goal,mainLane:main,build:sha(JSON.stringify(hashes)),hashes};
}
function evidence(base,a){
 ok(a&&typeof a.file==='string'&&/^[a-f0-9]{64}$/.test(a.sha256||''),'artifact path + sha256 required');
 ok(!path.isAbsolute(a.file)&&!a.file.split(/[\\/]/).includes('..'),'artifact must stay in this run directory');
 const p=fs.realpathSync(path.join(base,a.file)),real=fs.realpathSync(base);
 ok(p.startsWith(real+path.sep),'artifact cannot resolve outside run directory');
 const s=fs.statSync(p);ok(s.isFile()&&s.size>0&&s.size<=8*1024*1024,'artifact must be a bounded nonempty file');
 const b=fs.readFileSync(p);ok(sha(b)===a.sha256,'artifact checksum mismatch: '+a.file);
 return {p,b};
}
function meta(x,b){
 ok(x.project===project&&x.goal===goal&&x.build===b.build,'wrong project/goal/build; rerun check before this attempt');
 ok(lanes.has(x.lane),'unknown evidence lane');
 const h=x.host||{};
 ok(typeof h.product==='string'&&h.product.trim()&&typeof h.model==='string'&&h.model.trim()&&typeof h.context==='string'&&h.context.trim(),'record observed host product/model/context; use not-reported, never guess');
 ok(h.model!=='not-reported'||h.context!=='not-reported','unknown model needs a stable run context; do not combine with other sessions');
 if(x.lane===main){
  ok(h.provider==='OpenAI'&&['Codex','ChatGPT','ChatGPT Work','Dot'].includes(h.product)&&h.runtime==='native-host','actual native OpenAI host is distinct from API gateway, development assistant and protocol test');
 } 
 ok(x.release===false&&x.signature===null,'exercise never releases or signs, test actor is not human signature');
}
function sameHost(a,b){return ['provider','product','model','context','runtime'].every(k=>a[k]===b[k]);}
function item(a){const j=JSON.parse(a.b.toString('utf8'));ok(typeof j.id==='string'&&j.id.length>0&&typeof j.text==='string'&&j.text.trim(),'input must be the original item {id,text}');return j;}
function readFirst(base,first,root,run){
 const f=evidence(base,first),x=JSON.parse(f.b.toString('utf8'));const dir=path.dirname(f.p);
 meta(x,root);
 ok(x.lane===run.lane&&sameHost(x.host,run.host),'first record and next run must use same lane, host/model/context');
 ok(x.attempt===1&&x.fresh===true&&x.independent===true,'first attempt must be a new independently withheld item; old regression is not first evidence');
 ok(['pass','fail'].includes(x.outcome),'first result must explicitly pass or fail');
 ok(typeof x.observation==='string'&&x.observation.trim().length>=8,'name independently checkable private observation (not context-memory alone)');
 const original=item(evidence(dir,x.artifacts?.input));
 ok(x.caseId===original.id&&x.textSha256===sha(Buffer.from(original.text,'utf8')),'input item id/text digest mismatch');
 const raw=evidence(dir,x.artifacts?.raw);
 if(x.outcome==='pass'){
  const r=JSON.parse(raw.b.toString('utf8'));
  ok(r.release===false&&r.signature===null&&r.reviewRequired===true&&r.board?.reference===null,'host pass means only pending unconfirmed draft, no signature or points');
  ok(r.import?.item?.id===original.id&&r.import?.item?.text===original.text,'draft not bound to original input');
  ok(r.schema==='retest-host-draft-v1'&&r.status==='pending-review'&&r.ticketIssued===false,'host candidate schema/status or ticket invalid');
  ok(r.inspection&&typeof r.inspection==='object','missing reviewable inspection');
  const fact=JSON.parse(evidence(dir,x.artifacts?.facts).b.toString('utf8')),rc=r.import.receipt;
  ok(fact.id===original.id&&rc?.provenance==='host-agent-supplied'&&rc.providerIdentityVerified===false,'source/facts/provenance mismatch');
  ok(rc.source_sha256===x.textSha256&&rc.input_sha256===sha(JSON.stringify(original))&&rc.business_sha256===sha(rc.business_output)&&isDeepStrictEqual(JSON.parse(rc.business_output),fact),'fact/raw/draft digest mismatch');
 } else ok(typeof x.failureReason==='string'&&x.failureReason.trim().length>0,'first failure needs reason, preserve raw failure');
 return x;
}
function admit(root,manifest){
 const run=read(manifest),base=path.dirname(path.resolve(manifest));meta(run,root);
 ok(['single','diagnostic','expand','development'].includes(run.phase),'invalid phase');
 const scope=run.lane===main?'candidate-native-host':'separate-'+run.lane;
 if(run.phase==='development')ok(run.lane!==main,'host first attempt cannot be relabelled development to skip admission');
 if(run.phase==='expand'||run.phase==='diagnostic')ok(run.lane===main,'separate experimental lanes use development; no host expansion');
 if(run.phase==='single'){
  const q=item(evidence(base,run.input));ok(run.fresh===true&&run.independent===true&&run.attempt===1,'single first attempt must be a new independent item');
  return {ok:true,scope,phase:run.phase,caseId:q.id,textSha256:sha(Buffer.from(q.text,'utf8')),maxAttempts:1,mainLaneExpansionAdmission:false,warning:'Permission to attempt once; no model result yet.'};
 }
 if(run.phase==='expand'||run.phase==='diagnostic'){
  const first=readFirst(base,run.first,root,run);
  if(run.phase==='expand'){
   ok(first.outcome==='pass','first failed; preserve it and diagnose before another independent first attempt, not batch');
   ok(Array.isArray(run.nextInputs)&&run.nextInputs.length>0,'next independent input file hashes required');
   const ids=new Set([first.caseId]),texts=new Set([first.textSha256]);
   for(const a of run.nextInputs){const q=item(evidence(base,a)),h=sha(Buffer.from(q.text,'utf8'));ok(!ids.has(q.id)&&!texts.has(h),'repeated old item or duplicate next input');ids.add(q.id);texts.add(h);}
  }else ok(typeof run.diagnosis==='string'&&run.diagnosis.trim().length>=5,'diagnostic run needs a targeted reason, not batch scoring');
  return {ok:true,scope,phase:run.phase,firstOutcome:first.outcome,mainLaneExpansionAdmission:run.lane===main&&first.outcome==='pass',warning:'Artifact consistency only; claimed host identity, observation and independent freshness require human audit. Never human/physical/efficiency proof.'};
 }
 return {ok:true,scope,phase:run.phase,mainLaneExpansionAdmission:false,warning:'Separate development evidence; cannot mark native host passed.'};
}
if(require.main===module){
 try{const [cmd,arg]=process.argv.slice(2),root=loadRoot(process.cwd());
 const result=cmd==='check'?{ok:true,...root,warning:'No model or device called; Qwen/API not required.'}:cmd==='admit'&&arg?admit(root,path.resolve(arg)):(()=>{throw Error('usage: node gate/preflight.cjs check | admit <run.json>');})();
 console.log(JSON.stringify(result,null,2));
 }catch(e){console.error('BLOCK: '+e.message);process.exitCode=2;}
}
module.exports={loadRoot,admit,sha,project,goal,main};
