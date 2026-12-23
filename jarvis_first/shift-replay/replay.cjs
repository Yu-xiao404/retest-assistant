'use strict';
const fs=require('node:fs'),path=require('node:path');
const receipt=require('./receipt-fork.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
const own=(o,k)=>Object.hasOwn(o,k);
const text=x=>typeof x==='string'&&x.trim()!==''&&!x.includes('|');
const cellByType={sample:'anomaly-identity',reference:'reference-identity',qualify:'backup-qualification',fixture_change:'backup-qualification',sample_done:'sample-cross',sample_pending:'sample-cross',reference_done:'reference-original',reference_pending:'reference-original',handoff:'handoff'};
const canonical=x=>JSON.stringify(Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])));
const fields=['eventId','prev','task','round','boardVersion','cell','type','actor','id','channel','note'];
function format(e){
 return e&&typeof e==='object'&&!Array.isArray(e)&&Object.keys(e).every(k=>fields.includes(k))&&fields.every(k=>own(e,k))&&
  ['eventId','task','round','boardVersion','cell','type','actor'].every(k=>text(e[k]))&&
  (e.prev===null||text(e.prev))&&typeof e.note==='string'&&cellByType[e.type]===e.cell&&
  (e.type==='handoff'?e.id===null&&e.channel===null:text(e.id)&&['A','B','normal'].includes(e.channel));
}
function getReceipt(l){
 const e=l.events[0];if(!e)return null;
 return receipt(l.events.map((v,i)=>({...v,seq:i+1})),[e.task,e.round]);
}
const stateSummary=r=>r?{sample:r.sample,reference:r.ref,origin:r.origin,alternate:r.alt,qualification:r.qualified,sampleState:r.sampleState,referenceState:r.refState,sampleEvidence:r.sampleEvidence,rejected:r.rejected}:null;
function derive(l,allowNew){
 const r=getReceipt(l);
 const common={release:false,reviewRequired:true,state:stateSummary(r),tip:l.events.at(-1)?.eventId??null,newProposals:[]};
 const ask=(s)=>({...common,action:'ask',issues:s});
 if(!r)return ask(['请登记任务与异常件、参考件及路径']);
 if(r.rejected.length)return ask(['登记事件归属冲突，请人工核对：'+r.rejected.join(',')]);
 if(!r.sample||!r.ref)return ask(['异常件或正常参考件编号未确认']);
 if(r.qualified!=='valid')return ask(['另路 '+r.alt+' 当前资格未确认']);
 const questions=[];
 if(r.sampleState==='unknown')questions.push(r.sample+' → '+r.alt+' 本轮是否实际测量？');
 if(r.refState==='unknown')questions.push(r.ref+' → '+r.origin+' 本轮是否实际测量？');
 if(r.sampleState==='done'&&r.sampleEvidence!=='verified_current_generation')questions.push('请核对 '+r.sample+' → '+r.alt+' 测量时资格及当前变更是否影响本轮证据；不自动重测。');
 if(questions.length)return ask(questions);
 if(r.sampleState==='done'&&r.refState==='done')return {...common,action:'stop',issues:[]};
 const root=l.events[0],actions=[];
 if(r.sampleState==='pending')actions.push({role:'sample',cell:'sample-cross',id:r.sample,channel:r.alt});
 if(r.refState==='pending')actions.push({role:'reference',cell:'reference-original',id:r.ref,channel:r.origin});
 for(const a of actions){a.task=root.task;a.round=root.round;a.boardVersion=root.boardVersion;a.proposalId=[a.task,a.round,a.boardVersion,a.cell,a.id,a.channel].join('|');a.status='待人工核对';}
 const novel=actions.filter(a=>!l.proposed.includes(a.proposalId));
 if(allowNew)for(const a of novel)l.proposed.push(a.proposalId);
 return {...common,action:novel.length&&allowNew?'preview':'pending-review',issues:[],newProposals:allowNew?novel:[],allPending:actions};
}
function ingest(previous,batch){
 if(!previous||!Array.isArray(previous.events)||!Array.isArray(previous.proposed)||!Array.isArray(batch)||batch.length===0)throw Error('无效账本或空票');
 const l=copy(previous),newIds=[],duplicates=[];
 const reject=(issue)=>({ledger:previous,card:{action:'ask',release:false,reviewRequired:true,issue:'冲突，未写入本批',issues:[issue],newProposals:[],tip:previous.events.at(-1)?.eventId??null,state:stateSummary(getReceipt(previous))}});
 for(const e of batch){
  if(!format(e))return reject('事件字段、对象/路径或格名不合规则，需核对');
  const existing=l.events.find(x=>x.eventId===e.eventId);
  if(existing){
   if(canonical(existing)!==canonical(e))return reject('事件 '+e.eventId+' 同ID内容冲突，请核对，不静默覆盖');
   duplicates.push(e.eventId);continue;
  }
  const tip=l.events.at(-1),root=l.events[0];
  if(root&&['task','round','boardVersion'].some(k=>e[k]!==root[k]))return reject('任务ID、轮次或板版不符，不能合并');
  if(e.prev!==(tip?.eventId??null))return reject('事件 '+e.eventId+' 前序缺失、过期或分叉；当前末尾 '+(tip?.eventId??'无')+'，请人工确定先后');
  l.events.push(e);
  const r=getReceipt(l);
  if(r.rejected.includes(l.events.length))return reject('事件 '+e.eventId+' 的件号/路径/角色归属与登记不符');
  newIds.push(e.eventId);
 }
 if(newIds.length===0){
  const current=derive(l,false);
  return {ledger:previous,card:{action:'stale',release:false,reviewRequired:true,issues:['小票事件已登记，旧票不再派发；当前状态见下'],newProposals:[],duplicateEventIds:duplicates,tip:l.events.at(-1)?.eventId??null,currentAction:current.action,state:current.state}};
 }
 return {ledger:l,card:{...derive(l,true),acceptedEventIds:newIds,duplicateEventIds:duplicates}};
}
function read(f){return JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));}
if(require.main===module){
 try{
  if(process.argv.length!==5)throw Error('Usage: node replay.cjs <ledger.json> <incoming.json> <new-card.json>');
  const [ledger,batch,out]=process.argv.slice(2);
  if(new Set([ledger,batch,out].map(x=>path.resolve(x).toLowerCase())).size!==3||fs.existsSync(out))throw Error('账本/输入/新输出必须不同，输出不得覆盖');
  const previous=fs.existsSync(ledger)?read(ledger):{events:[],proposed:[]};
  const result=ingest(previous,read(batch));
  // Serial demo only. This is not a transaction, a write lock, or an atomic multi-file commit.
  if(result.ledger!==previous)fs.writeFileSync(ledger,JSON.stringify(result.ledger,null,2)+'\n','utf8');
  fs.writeFileSync(out,JSON.stringify(result.card,null,2)+'\n',{encoding:'utf8',flag:'wx'});
  console.log(result.card.action+' / '+result.card.newProposals.length+' new preview proposal(s) / release=false');
 }catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={ingest,derive};

