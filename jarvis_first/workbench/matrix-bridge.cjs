
const fs=require('fs'),p=require('path'),crypto=require('crypto');
const file=p.join(__dirname,'matrix-development.json');
const canonical=()=>JSON.parse(fs.readFileSync(file,'utf8'));
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
function bridge(payload,raw){
 const fixed=canonical();
 const frozen=payload.item.id===fixed.item.id&&payload.item.text===fixed.item.text&&payload.receipt.business_output===fixed.receipt.business_output&&JSON.stringify(payload.review)===JSON.stringify(fixed.review);
 if(frozen&&(JSON.stringify(raw)!==JSON.stringify(payload.review.prediction)||payload.review.release!==false||payload.review.reviewRequired!==true))throw Error('frozen matrix review conflict');
 for(const k of ['initial','backup','reference','cross','reference_original'])if(!raw[k]||typeof raw[k]!=='object')throw Error('matrix field missing: '+k);
 const d={id:raw.id,anomaly:raw.initial,backup:{channel:raw.backup.channel,eligible:raw.backup.state,quote:raw.backup.quote},reference:{id:raw.reference.id,normal:raw.reference.state,quote:raw.reference.quote},sampleTest:raw.cross,referenceTest:raw.reference_original,ambiguity:Array.isArray(raw.ambiguity)?raw.ambiguity:[]};
 let temporal=null;
 if(frozen){const start=payload.item.text.indexOf(raw.backup.quote), end=payload.item.text.indexOf(raw.cross.quote)+raw.cross.quote.length;if(start<0||end<=start)throw Error('missing temporal source');temporal={text:payload.item.text.slice(start,end),locator:'synthetic://'+raw.id+'/original-handoff-temporal-span',priorQualificationQuote:raw.backup.quote,crossQuote:raw.cross.quote};}
 const matrix={columns:['A','B'],rows:[
 {id:raw.initial.id,cells:{[raw.initial.channel]:{status:'initial-abnormal',quote:raw.initial.quote},[raw.cross.channel]:{status:raw.cross.state==='done'?'cross-recorded':raw.cross.state,quote:raw.cross.quote}}},
 {id:raw.reference.id,cells:{[raw.backup.channel]:{status:'not-recorded-not-required',quote:null},[raw.reference_original.channel]:{status:raw.reference_original.state,quote:raw.reference_original.quote}},independentNormalQuote:raw.reference.quote}
 ]};
 return {converted:d,temporal,matrix,receipt:{replay:frozen,origin:frozen?'paired frozen public model receipt':'importer-supplied draft; not proven to come from model',providerReportedModel:frozen?payload.receipt.returned_model_identifiers:[],wallSeconds:frozen?payload.receipt.elapsed_wall_s:null,httpStatus:frozen?payload.receipt.network.http_status:null,rawBusinessSha256:sha(payload.receipt.business_output),reviewSha256:frozen?sha(JSON.stringify(payload.review)):null}};
}
module.exports={canonical,bridge};

