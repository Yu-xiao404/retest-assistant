'use strict';
// Single local review station. The host-generated pending artifact is read-only.
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),crypto=require('node:crypto');
const HOST=require('../jarvis_first/workbench/host.cjs');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const flat=x=>x&&typeof x==='object'&&!Array.isArray(x);
const fields=['anomaly','backup','reference','sampleTest','referenceTest'];
const no={decision:'ask',release:false,signature:null,reviewRequired:true,actions:[],points:null,board:{reference:null,release:false}};
function complete(v){
 return v?.release===false&&v.signature===null&&v.audit?.reviewedFields?.length===5&&v.board?.reason!=='review-incomplete-or-inconsistent';
}
function ticketAllowed(v){
 if(!complete(v)||v.audit?.operatorDisputed===true)return false;
 const d=v.draft, a=d?.actions||[];
 return (d?.decision==='ask'||d?.decision==='stop')?a.length===0&&v.board?.reference===null:
 d?.decision==='suggest'&&a.length===1&&!!v.board?.reference;
}
function createServer(filename,{simulationOnly=false}={}){
 const file=path.resolve(filename);
 const bytes=()=>{const st=fs.statSync(file);if(!st.isFile()||st.size>250000)throw Error('invalid pending file');return fs.readFileSync(file);};
 const frozen=bytes(),digest=sha(frozen),pending=JSON.parse(frozen);
 let validated=null;try{validated=HOST.validatePending(pending);}catch{}
 let state,changed=false;
 function fresh(){return{token:crypto.randomBytes(24).toString('hex'),seq:-1,result:null,reviewHash:null,disputed:false,ticket:null};}
 state=fresh();
 function fixed(){
  if(changed)throw Error('pending replaced');
  try{if(sha(bytes())!==digest)throw Error('pending replaced');}catch(e){changed=true;state=fresh();throw Error('pending replaced');}
 }
 const server=http.createServer(async(req,res)=>{
  const reply=(code,obj,type='application/json')=>{
    res.writeHead(code,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; connect-src 'self'",'Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'});res.end(type==='application/json'?JSON.stringify(obj):obj);
  };
  const fail=(code,error)=>reply(code,{error,...no});
  const url=req.url||'';
  const own='127.0.0.1:'+server.address()?.port;
  if(req.headers.host!==own)return fail(403,'仅允许直接访问本机核对入口');
  if(req.headers.origin&&req.headers.origin!=='http://'+own)return fail(403,'拒绝跨来源请求');
  try{
   if(req.method==='GET'&&(url==='/'||url==='/host-review.js'))return reply(200,fs.readFileSync(path.join(__dirname,url==='/'?'host-review.html':'host-review.js')),url==='/'?'text/html':'text/javascript');
   fixed();
   if(req.method==='GET'&&url==='/host/pending'){
    state=fresh();if(!validated)return fail(422,'宿主草稿不具备可核对证据；请澄清原话，不给测点。');
    return reply(200,{inspection:validated.inspection,pendingSha256:digest,token:state.token,seq:state.seq,source:'host-agent-supplied; provider identity not independently verified',simulationOnly,release:false,signature:null});
   }
   if(req.method!=='POST'||!['/host/review','/host/ticket','/host/download'].includes(url))return fail(404,'未找到');
   if(!validated)return fail(422,'宿主草稿未通过核验');
   if(!(req.headers['content-type']||'').toLowerCase().startsWith('application/json'))return fail(415,'需要JSON');
   let raw='';req.setEncoding('utf8');for await(const b of req){raw+=b;if(raw.length>60000)return fail(413,'核对过长');}
   const x=JSON.parse(raw);fixed();
   if(!flat(x)||Object.keys(x).sort().join('|')!=='disputed|pendingSha256|reviews|seq|token'||x.token!==state.token||x.pendingSha256!==digest||!Number.isSafeInteger(x.seq)||x.seq<0||!flat(x.reviews)||typeof x.disputed!=='boolean'||Object.keys(x.reviews).some(k=>!fields.includes(k)))return fail(403,'核对会话/草稿不匹配，请刷新后重核');
   for(const [k,r] of Object.entries(x.reviews)){
     if(!flat(r)||r.checked!==true||!flat(r.value)||Object.keys(r).some(a=>!['checked','value','supplement','missingConfirmation','atMeasurementCurrent','temporalOriginalConfirmed'].includes(a)))return fail(400,'核对项目无效：'+k);
     if((r.supplement!==undefined)&&(!flat(r.supplement)||typeof r.supplement.text!=='string'||typeof r.supplement.locator!=='string'))return fail(400,'依据格式无效');
   }
   const h=sha(JSON.stringify({reviews:x.reviews,disputed:x.disputed}));
   if(url==='/host/review'){
     if(x.seq<=state.seq||state.disputed&&!x.disputed)return fail(409,'已撤销或过期的核对状态，请刷新后重核');
     state.seq=x.seq;state.result=null;state.reviewHash=h;state.disputed=x.disputed;state.ticket=null;
     const result=HOST.reviewScore(pending,x.reviews,{fixture:'healthy',board_revision:'R1',disputed:x.disputed});
     state.result=result;
     return reply(200,{...result,receiptAllowed:!state.disputed&&ticketAllowed(result),pendingSha256:digest,simulationOnly,operatorSignatureVerified:false});
   }
   if(x.seq!==state.seq||h!==state.reviewHash||x.disputed||state.disputed||!state.result||!ticketAllowed(state.result))return fail(409,'核对未完成、草稿已变更或建议已撤销，禁止小票');
   if(url==='/host/ticket'){
     const result=HOST.reviewScore(pending,x.reviews,{fixture:'healthy',board_revision:'R1',disputed:false});
     if(!ticketAllowed(result)){state.ticket=null;return fail(409,'规则或R1证据变化，禁止小票');}
     if(!state.ticket)state.ticket={...result,schema:'retest-host-review-ticket-v1',receiptState:'generated',receiptKind:result.draft.decision==='ask'?'clarification-only':result.draft.decision,pendingSha256:digest,ticketId:crypto.randomBytes(16).toString('hex'),operatorInput:simulationOnly?'automated-simulated-choices':'operator-supplied-unverified-assertion',simulationOnly,operatorSignatureVerified:false,signature:null,release:false,scope:'虚构低压教学 · 未签认 · 不放行；没有设备控制'};
     return reply(200,{receiptState:'generated',ticketId:state.ticket.ticketId,simulationOnly,release:false,signature:null});
   }
   if(!state.ticket)return fail(409,'需先生成小票');
   const result=HOST.reviewScore(pending,x.reviews,{fixture:'healthy',board_revision:'R1',disputed:false});
   if(!ticketAllowed(result)||JSON.stringify(result.board)!==JSON.stringify(state.ticket.board)||JSON.stringify(result.draft)!==JSON.stringify(state.ticket.draft)){state.ticket=null;return fail(409,'规则或R1证据变化，禁止下载');}
   return reply(200,{...state.ticket,receiptState:'download-requested'});
  }catch(e){return fail(changed?409:400,changed?'待核文件已变化；本次核对、小票全部作废，需重启。':'核对失败；不派测、不出点。');}
 });
 return server;
}
if(require.main===module){
 try{
   const args=process.argv.slice(2);if(args.length<1||args.length>2)throw Error('node mobile/host-review.cjs path/to/pending.json [PORT]');
   const p=Number(args[1]||3012);if(!Number.isInteger(p)||p<1||p>65535)throw Error('invalid port');
   const s=createServer(args[0],{simulationOnly:process.env.RETEST_HOST_BROWSER_SIMULATION==='1'});s.listen(p,'127.0.0.1',()=>console.log('Host pending review: http://127.0.0.1:'+p+'/'));
 }catch(e){console.error(e.message);process.exitCode=2;}
}
module.exports={createServer};
