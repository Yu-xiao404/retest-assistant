'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),crypto=require('node:crypto');
const run=fs.mkdtempSync(path.join(__dirname,'demo-'));
const base={task:'VIRTUAL-TASK-27',round:'ROUND-1',boardVersion:'R1'};
const event=(eventId,prev,cell,type,actor,id,channel,note)=>({eventId,prev,...base,cell,type,actor,id,channel,note});
const e1=event('E1',null,'anomaly-identity','sample','shift1','S73','A','异常件在原路，虚构登记');
const e2=event('E2','E1','reference-identity','reference','shift1','R64','normal','参考件资格，虚构登记');
const e3=event('E3','E2','backup-qualification','qualify','shift1','B','B','备用路确认，虚构登记');
const e4=event('E4','E3','reference-original','reference_done','shift1','R64','A','已经做过，虚构登记');
const e5=event('E5','E4','handoff','handoff','shift1',null,null,'计划S73去B，但没人确认实际做没做；只是交班');
const e6=event('E6','E5','sample-cross','sample_pending','shift2','S73','B','后班新证据：明确本轮未做，虚构登记');
const e7=event('E7','E6','sample-cross','sample_done','shift2','S73','B','后班新证据：本轮已经做完，虚构登记');
const branch=event('E8-conflict','E5','sample-cross','sample_pending','other', 'S73','B','冲突旧分支，无可证明当前前序');
const missing=event('E9-no-predecessor',null,'sample-cross','sample_pending','other','S73','B','没有前序证据');
const changed={...e6,note:'同ID异内容：有人说已交接但无证据'};
const steps=[
 {name:'01-plan-only',batch:[e1,e2,e3,e4,e5],expected:'ask',n:0,tip:'E5'},
 {name:'02-confirmed-missing',batch:[e6],expected:'preview',n:1,tip:'E6'},
 {name:'03-duplicate-pending',batch:[e6],expected:'stale',n:0,tip:'E6'},
 {name:'04-completed-backfill',batch:[e7],expected:'stop',n:0,tip:'E7'},
 {name:'05-reimport-old-ticket',batch:[e1,e2,e3,e4,e5,e6],expected:'stale',n:0,tip:'E7'},
 {name:'06-conflicting-branch',batch:[branch],expected:'ask',n:0,tip:'E7'},
 {name:'07-no-predecessor',batch:[missing],expected:'ask',n:0,tip:'E7'},
 {name:'08-same-id-different-content',batch:[changed],expected:'ask',n:0,tip:'E7'}
];
const ledger=path.join(run,'ledger.json'),results=[];
const hash=f=>fs.existsSync(f)?crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'):null;
for(const s of steps){
 const input=path.join(run,s.name+'.incoming.json'),output=path.join(run,s.name+'.card.json');
 fs.writeFileSync(input,JSON.stringify(s.batch,null,2)+'\n');
 const before=hash(ledger);
 const proc=spawnSync(process.execPath,[path.join(__dirname,'replay.cjs'),ledger,input,output],{encoding:'utf8'});
 assert.equal(proc.status,0,proc.stderr);
 const card=JSON.parse(fs.readFileSync(output,'utf8'));
 assert.equal(card.action,s.expected,s.name);assert.equal(card.newProposals.length,s.n,s.name);assert.equal(card.tip,s.tip,s.name);assert.equal(card.release,false,s.name);
 if(s.name==='01-plan-only')assert.deepEqual(card.issues,['S73 → B 本轮是否实际测量？']);
 if(s.name==='02-confirmed-missing')assert.deepEqual(card.newProposals.map(x=>[x.id,x.channel,x.status]),[['S73','B','待人工核对']]);
 if(s.name==='05-reimport-old-ticket')assert.equal(card.currentAction,'stop');
 if(s.name==='03-duplicate-pending'||s.name.startsWith('05')||s.name.startsWith('06')||s.name.startsWith('07')||s.name.startsWith('08'))assert.equal(hash(ledger),before,'ledger unchanged '+s.name);
 results.push({name:s.name,expected:s.expected,actual:card.action,newProposals:card.newProposals.length,release:card.release,tip:card.tip,issues:card.issues,ledgerUnchanged:hash(ledger)===before,pass:true});
}
assert.equal(results.reduce((n,r)=>n+r.newProposals,0),1);
const final=JSON.parse(fs.readFileSync(ledger,'utf8'));assert.equal(final.events.length,7);assert.equal(final.proposed.length,1);
const out={scope:'人工编造发生事件的串行CLI回放；无实物、无工时、无并发保证',runDirectory:path.basename(run),passed:results.length,total:steps.length,uniquePreviewProposals:1,totalActualRelease:0,finalEvents:7,results};
fs.writeFileSync(path.join(run,'results.json'),JSON.stringify(out,null,2)+'\n');
console.log(JSON.stringify(out,null,2));

