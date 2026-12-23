
const fs=require('node:fs'), path=require('node:path'), rl=require('node:readline/promises');
const receipt=require('../../candidate1/receipt-audit/receipt-fork.cjs');
function card(r,source){
 const result={scope:'draft only; supplied fields not independently authenticated',source,release:false,reviewRequired:true,signature:null,actions:[],questions:[],reason:[]};
 const orig=r.origin, alt=r.alt;
 if(!r.sample||!r.ref||r.sample===r.ref||!['A','B'].includes(orig)||alt!==(orig==='A'?'B':'A')) {result.questions.push('Confirm distinct abnormal and known-normal reference IDs and original route.');}
 if(r.ref && r.referenceNormal!==true)result.questions.push('Confirm reference ID and actual normal result.');
 if(r.sampleState==='unknown')result.questions.push('Was the abnormal sample tested on the alternate route?');
 if(r.sampleState==='done' && r.sampleEvidence!=='verified_current_generation')result.questions.push('Resolve whether the registered cross measurement is valid evidence for the current conditions; do not assume equivalence or automatically repeat.');
 if(r.sampleState==='pending' && r.qualified!=='valid')result.questions.push('Confirm the alternate route actual normal result for current conditions.');
 if(r.refState==='unknown')result.questions.push('Was the known-normal reference actually tested on the original route?');
 if(!source)result.questions.push('Provide source locator for verification.');
 if(result.questions.length){result.decision='ask';result.reason.push('Unresolved necessary facts; no point suggestion.');return result;}
 if(r.sampleState==='pending')result.actions.push({role:'abnormal',id:r.sample,channel:alt,reason:'Explicitly pending cross-test; alternate currently qualified.',signature:null,release:false});
 if(r.refState==='pending')result.actions.push({role:'reference',id:r.ref,channel:orig,reason:'Explicitly pending reference-on-original; reference declared normal.',signature:null,release:false});
 result.decision=result.actions.length?'suggest':'stop';
 result.reason.push(result.actions.length?'Only explicitly missing retests shown, each needs separate signoff.':'Both retests recorded and cross evidence qualified for current generation; retain record.');
 return result;
}
function fromEvents(f){
 const r=receipt(f.events,f.target);
 return card({...r, referenceNormal:!!r.ref},f.source || null);
}
function fromForm(header,form){
 const domain={qualification:['valid','unknown'],sample:['pending','done_valid_current','done_unverified','done_previous','unknown'],reference:['pending','done','unknown']};
 for(const k of Object.keys(domain))if(!domain[k].includes(form[k]))throw Error('Invalid '+k+' selection');
 const sampleState=form.sample.startsWith('done_')?'done':form.sample;
 const e={done_valid_current:'verified_current_generation',done_unverified:'unverified_at_measurement',done_previous:'verified_previous_generation'};
 return card({sample:header.sample,ref:header.ref,origin:header.origin,alt:header.origin==='A'?'B':'A',referenceNormal:header.referenceNormal===true,qualified:form.qualification,sampleState,sampleEvidence:e[form.sample]||'none',refState:form.reference},form.source||null);
}
async function main(){
 const [mode,file]=process.argv.slice(2);
 if(mode==='--events'){const f=JSON.parse(fs.readFileSync(file,'utf8'));for(const x of f)console.log(JSON.stringify({id:x.id,...fromEvents(x)},null,2));}
 else if(mode==='--form'){const x=JSON.parse(fs.readFileSync(file,'utf8'));console.log(JSON.stringify(fromForm(x.header,x.form),null,2));}
 else if(mode==='--interactive'){
  const header=JSON.parse(fs.readFileSync(file,'utf8'));
  console.log('Prefilled header; compare with source record:',JSON.stringify(header));
  const i=rl.createInterface({input:process.stdin,output:process.stdout});
  try{
    const qualification=await i.question('1. Alternate actual normal under current conditions [valid/unknown]: ');
    const sample=await i.question('2. Abnormal cross-test [pending/done_valid_current/done_unverified/done_previous/unknown]: ');
    const reference=await i.question('3. Normal reference on original [pending/done/unknown]: ');
    const source=await i.question('4. Source record locator (not proof): ');
    console.log(JSON.stringify(fromForm(header,{qualification,sample,reference,source}),null,2));
  }finally{i.close();}
 } else throw Error('Use --events fixtures.json | --form form.json | --interactive header.json');
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={fromEvents,fromForm};


