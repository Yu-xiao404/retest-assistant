function receipt(events,target,cutoff=Infinity){
  let sample=null,ref=null,origin=null,alt=null,qualified='unknown',qEv=null,sampleState='unknown',refState='unknown',sEv=null,rEv=null,rejected=[];
  let seen = new Set(), identities = []; let generation=0, sampleMeasurement=null, sampleHistory=[];
  for(const e of [...events].sort((a,b)=>a.seq-b.seq)){
    if(e.task!==target[0] || e.round!==target[1] || e.seq>cutoff) continue;
    if(seen.has(e.seq)||!e.actor){rejected.push(e.seq);continue;} seen.add(e.seq);
    switch(e.type){
      case 'sample':
        if(sample||!e.id||e.id===ref||!['A','B'].includes(e.channel)){rejected.push(e.seq);break;}
        sample=e.id;origin=e.channel;alt=origin==='A'?'B':'A';identities.push(e);break;
      case 'reference':
        if(ref||!e.id||e.id===sample||e.channel!=='normal'){rejected.push(e.seq);break;}
        ref=e.id;identities.push(e);break;
      case 'qualify':
        if(e.id!==alt){rejected.push(e.seq);break;} qualified='valid';qEv=e;break;
      case 'fixture_change':
        if(e.id!==alt){rejected.push(e.seq);break;} generation++;qualified='unknown';qEv=e;break;
      case 'sample_done':case 'sample_pending':
        if(!sample||e.id!==sample||e.channel!==alt){rejected.push(e.seq);break;}
        sampleState=e.type==='sample_done'?'done':'pending';sEv=e;if(e.type==='sample_done'){sampleMeasurement={seq:e.seq,generation,atMeasurement:qualified,qualificationEventSeq:qEv?.seq??null};sampleHistory.push(sampleMeasurement);}else{sampleMeasurement=null;}break;
      case 'reference_done':case 'reference_pending':
        if(!ref||e.id!==ref||e.channel!==origin){rejected.push(e.seq);break;}
        refState=e.type==='reference_done'?'done':'pending';rEv=e;break;
      case 'handoff': break;
      default: rejected.push(e.seq);
    }
  }
  const sampleEvidence=!sampleMeasurement?'none':sampleMeasurement.atMeasurement!=='valid'?'unverified_at_measurement':sampleMeasurement.generation!==generation?'verified_previous_generation':'verified_current_generation'; return {sample,ref,origin,alt,qualified,sampleState,refState,rejected,idents:identities,qEv,sEv,rEv,generation,sampleMeasurement,sampleHistory,sampleEvidence};
}

module.exports=receipt;
