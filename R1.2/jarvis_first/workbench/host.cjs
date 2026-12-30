'use strict';
// Host-agent extraction, no credentials/network, no authority to issue a ticket.
const fs=require('node:fs'), crypto=require('node:crypto'), path=require('node:path');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const fields={initial:['id','channel','quote'],backup:['channel','state','quote'],reference:['id','state','quote'],cross:['id','channel','state','quote'],reference_original:['id','channel','state','quote']};
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join('|')===keys.slice().sort().join('|');
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(x);
const gate={release:false,reviewRequired:true,signature:null,ticketIssued:false};
function read(file,max=100000){const st=fs.statSync(file);if(!st.isFile()||st.size>max)throw Error('invalid input file');return JSON.parse(fs.readFileSync(file,'utf8'));}
function matrixOK(item,facts){
 if(!exact(item,['id','text'])||!validId(item.id)||typeof item.text!=='string'||!item.text.trim()||item.text.length>6000)throw Error('invalid item');
 if(!exact(facts,['id',...Object.keys(fields)])||facts.id!==item.id)throw Error('invalid matrix or record id');
 for(const [k,keys] of Object.entries(fields)){const v=facts[k];if(!exact(v,keys))throw Error('invalid field '+k);
 if('id'in v&&v.id!==null&&!validId(v.id))throw Error('invalid object id '+k);
 if('channel'in v&&!['A','B',null].includes(v.channel))throw Error('invalid channel '+k);
 if(v.quote!==null&&!(typeof v.quote==='string'&&v.quote.trim()&&item.text.includes(v.quote)))throw Error('quote is not verbatim: '+k);
 const allowed=k==='backup'||k==='reference'?['yes','no','unknown','conflict']:['done','missing','unknown','conflict'];
 if('state'in v&&!allowed.includes(v.state))throw Error('invalid state '+k);}
}
function loadEngine(){return __dirname;}
function draft(item,facts){
 const base={schema:'retest-host-draft-v1',source:'host-agent-supplied; runtime model identity not independently verified',status:'pending-review',scope:'synthetic low-voltage teaching only',generatedAt:new Date().toISOString(),...gate,board:{reference:null,release:false},actions:[]};
 try{matrixOK(item,facts);}catch(e){return {...base,status:'blocked-invalid-facts',message:e.message,import:null,inspection:null};}
 const business=JSON.stringify(facts), imported={item,receipt:{status:'completed',business_output:business,provenance:'host-agent-supplied',returned_model_identifiers:[],providerIdentityVerified:false,source_sha256:sha(item.text),input_sha256:sha(JSON.stringify(item)),business_sha256:sha(business)}};
 try{const inspection=require(path.join(loadEngine(),'ai-review.cjs')).inspect(imported);return {...base,import:imported,inspection};}
 catch{return {...base,status:'blocked-needs-clarification',message:'不确定或冲突的身份、通道、原文证据；尚不能形成核对卡。请澄清，不派测点。',import:null,inspection:null,sourceRecord:item,candidateFacts:facts};}
}
function validatePending(pending){
 if(!pending||pending.schema!=='retest-host-draft-v1'||pending.status!=='pending-review'||!pending.import||pending.release!==false||pending.reviewRequired!==true||pending.ticketIssued!==false||pending.signature!==null||pending.board?.reference!==null)throw Error('reviewable pending draft required');
 const {item,receipt}=pending.import;
 if(!Array.isArray(pending.actions)||pending.actions.length||pending.board.release!==false||
    receipt.providerIdentityVerified!==false||!Array.isArray(receipt.returned_model_identifiers)||receipt.returned_model_identifiers.length)
   throw Error('inconsistent draft authority');
 if(receipt.provenance!=='host-agent-supplied'||sha(receipt.business_output)!==receipt.business_sha256||sha(item.text)!==receipt.source_sha256||sha(JSON.stringify(item))!==receipt.input_sha256)throw Error('source integrity mismatch');
 matrixOK(item,JSON.parse(receipt.business_output));
 // Re-run original inspection; never trust supplied pending.inspection.
 const AI=require(path.join(loadEngine(),'ai-review.cjs'));
 return {import:pending.import,inspection:AI.inspect(pending.import)};
}
function reviewScore(pending,reviews,{fixture='healthy',board_revision='R1',disputed=false}={}){
 const validated=validatePending(pending);
 if(!reviews||typeof reviews!=='object'||Array.isArray(reviews))throw Error('human review simulation object required');
 const dir=loadEngine(),AI=require(path.join(dir,'ai-review.cjs')),engine=require(path.join(dir,'server.cjs'));
 return AI.evaluate({import:validated.import,reviews,fixture,board_revision,disputed},engine.run);
}
function simulatedReview(pending,reviews){
 const result=reviewScore(pending,reviews);
 return {schema:'retest-host-simulation-v1',scope:'synthetic software test only; automated simulated acknowledgements ARE NOT human confirmation',simulationOnly:true,operatorConfirmed:false,...gate,simulatedResult:result};
}
function command(argv){
 const [op,...rest]=argv, opts={};if(rest.length%2)throw Error('key/value args required');
 for(let i=0;i<rest.length;i+=2){if(!rest[i].startsWith('--')||Object.hasOwn(opts,rest[i]))throw Error('invalid arg');opts[rest[i]]=rest[i+1];}
 let result;
 if(op==='draft'&&exact(opts,['--input','--facts','--out']))result=draft(read(opts['--input']),read(opts['--facts']));
 else if(op==='simulated-review'&&exact(opts,['--draft','--reviews','--out']))result=simulatedReview(read(opts['--draft'],250000),read(opts['--reviews']));
 else throw Error('only draft and simulated-review are supported; no ticket or signing operation');
 fs.writeFileSync(opts['--out'],JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({status:result.status||'simulated-only',out:opts['--out'],release:false,reviewRequired:true,ticketIssued:false}));
}
if(require.main===module){try{command(process.argv.slice(2));}catch(e){console.error('Blocked: '+e.message);process.exitCode=2;}}
module.exports={draft,validatePending,reviewScore,simulatedReview,command};
