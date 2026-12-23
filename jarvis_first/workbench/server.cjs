
const http=require('node:http'),fs=require('node:fs'),p=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process');
const {fromForm}=require('../comparison/tool.cjs'); const AI=require('./ai-review.cjs'); const MODEL=require('./model-adapter.cjs');
const root=__dirname,port=18743;
function run(x){
 const h=x.header||{}, f=x.form||{}, fixture=x.fixture, revision=x.board_revision;
 const safe={sample:typeof h.sample==='string'?h.sample:'',ref:typeof h.ref==='string'?h.ref:'',origin:h.origin,referenceNormal:h.referenceNormal===true};
 const idOk=h.identityConfirmed===true&&/^[A-Za-z0-9_-]+$/.test(safe.sample)&&/^[A-Za-z0-9_-]+$/.test(safe.ref)&&safe.sample!==safe.ref;
 const source=typeof f.source==='string'?f.source.trim():'';
 let draft=fromForm({...safe,sample:idOk?safe.sample:null},{...f,source});
 if(!idOk){draft.decision='ask';draft.actions=[];draft.questions.unshift('Confirm distinct sample and reference identity against source.');}
 if(f.qualification!=='valid'&&draft.decision==='suggest'){draft.decision='ask';draft.actions=[];draft.questions.push('Current alternate qualification has not been confirmed. No drawing points.');}
 let board={release:false,reference:null,reason:'not-single-unambiguous-supplement'};
 if(draft.decision==='suggest'&&draft.actions.length===1&&draft.questions.length===0&&idOk){
  const card={release:false,reviewRequired:true,board_revision:revision,action:'dispatch',issues:[],actions:draft.actions.map(a=>({role:a.role==='abnormal'?'sample':'reference',id:a.id,channel:a.channel}))};
  try{const r=cp.execFileSync('python',['-B',p.join(root,'lookup.py'),'lookup'],{input:JSON.stringify({fixture,card}),encoding:'utf8',timeout:10000,windowsHide:true});board=JSON.parse(r);}
  catch(e){board={release:false,reference:null,reason:'board-source-check-failed'};}
 }
 return {scope:'synthetic demonstration only; non-blind, non-physical, no instrument control',generatedAt:new Date().toISOString(),source,sourceStatus:'operator supplied, not independently authenticated',input:{header:safe,identityConfirmed:idOk,form:{...f,source},fixture,board_revision:revision},draft,board,reviewRequired:true,signature:null,release:false};
}
function json(res,status,v){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(v,null,2));}
async function body(req){let data='';for await(const c of req){data+=c;if(data.length>32768)throw Error('request too large');}return JSON.parse(data);}
const server=http.createServer(async(req,res)=>{
 try{
  if(req.method==='GET'&&req.url==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});return res.end(fs.readFileSync(p.join(root,'index.html')));}
  if(req.method==='GET'&&req.url==='/ai'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});return res.end(fs.readFileSync(p.join(root,'ai.html')));}
  if(req.method==='GET'&&(req.url==='/api/ai/demo'||req.url==='/api/ai/demo-matrix')){const data=AI.demo(req.url.endsWith('-matrix')?'matrix':undefined);return json(res,200,{import:data,inspection:AI.inspect(data)});}
  if(req.method==='GET'&&req.url==='/api/ai/model-health')return json(res,200,MODEL.health());
  if(req.method==='POST'&&req.url==='/api/ai/extract'){const result=await MODEL.extract(await body(req));return json(res,result.ok?200:result.httpStatus,result);}
  if(req.method==='POST'&&req.url==='/api/ai/import'){return json(res,200,AI.inspect(await body(req)));}
  if(req.method==='GET'&&req.url==='/health')return json(res,200,{ok:true,release:false});
  if(req.method==='POST'&&(req.url==='/api/card'||req.url==='/api/export'||req.url==='/api/ai/card'||req.url==='/api/ai/export')){
   const data=await body(req); const result=req.url.startsWith('/api/ai/')?AI.evaluate(data,run):run(data);
   if(result.audit?.model)result.audit.model.serverAttestation=MODEL.attestImport(data.import);
   if(req.url==='/api/export'||req.url==='/api/ai/export'){
    const dir=p.join(root,'receipts');fs.mkdirSync(dir,{recursive:true});
    const name='synthetic-receipt-'+Date.now()+'-'+crypto.randomBytes(4).toString('hex')+'.json';
    const data=JSON.stringify({...result,receiptName:name},null,2);fs.writeFileSync(p.join(dir,name),data,{flag:'wx'});
    res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Content-Disposition':'attachment; filename="'+name+'"','Cache-Control':'no-store'});return res.end(data);
   }
   return json(res,200,result);
  }
  json(res,404,{error:'not found',release:false});
 }catch(e){json(res,400,{error:'invalid input or request',release:false,reviewRequired:true,signature:null,board:{reference:null}});}
});
if(require.main===module)server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port));
module.exports={run,server};



