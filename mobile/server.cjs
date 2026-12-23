const fs=require('node:fs'),http=require('node:http'),path=require('node:path')
const cases=require('./cases.cjs')
const {run}=require('../candidate/jarvis_first/workbench/server.cjs')
const keys=['origin','backup','reference','cross','back']
function evaluate(c,a){
 const labels=[c.s+' 初测原路',c.alt+' 路资格',c.r+' 的正常依据',c.s+' 在 '+c.alt+' 路的复测',c.r+' 在 '+c.o+' 路的复测']
 const expected=[c.o,c.eligible?'valid':'unknown',c.normal?'normal':'unknown',c.cross,c.back]
 const questions=[]
 keys.forEach((k,i)=>{
  if(a[k]!==expected[i])questions.push('请核实'+labels[i]+'。')
 })
 const base={release:false,signature:null,reviewRequired:true,actions:[],points:null}
 const ask=()=>({...base,decision:'ask',questions})
 if(questions.length)return ask()
 if(!c.eligible)questions.push('请核实 '+c.alt+' 路在测量时和当前工况下的资格。')
 if(!c.normal)questions.push('请核实参考件 '+c.r+' 本轮是否独立实测正常。')
 for(const [k,id,ch] of [['cross',c.s,c.alt],['back',c.r,c.o]])
  if(['plan','unknown'].includes(c[k]))questions.push(id+' 本轮已在 '+ch+' 路复测吗？')
 if(questions.length)return ask()
 const input={header:{sample:c.s,ref:c.r,origin:c.o,referenceNormal:true,identityConfirmed:true},
 form:{qualification:'valid',sample:c.cross==='done'?'done_valid_current':'pending',reference:c.back==='done'?'done':'pending',source:'synthetic://R1.1/'+c.id},
 fixture:'healthy',board_revision:'R1'}
 const v=run(input)
 if(v.draft.decision==='ask'||v.release!==false||v.signature!==null||v.draft.actions.length>1){
  questions.push('请核实交班依据与通道。');return ask()
 }
 const ref=v.board.reference
 return {...base,decision:v.draft.decision,actions:v.draft.actions,points:ref?{pins:ref.sample_connector_pins,probes:ref.probe_names}:null,boardReason:v.board.reason,questions:[]}
}
const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost').pathname
 function send(code,x,type='application/json'){
  res.writeHead(code,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
  res.end(type==='application/json'?JSON.stringify(x):x)
 }
 try{
  if(req.method==='GET'){
   if(url==='/report'&&fs.existsSync(path.join(__dirname,'../report.html')))return send(200,fs.readFileSync(path.join(__dirname,'../report.html')),'text/html')
   if(url==='/health')return send(200,{version:'R1.1',release:false})
   if(url==='/cases')return send(200,cases)
   if(url==='/'||/^\/study\/(?:[1-9]|10)$/.test(url))return send(200,fs.readFileSync(path.join(__dirname,'index.html')),'text/html')
   if(url==='/app.js')return send(200,fs.readFileSync(path.join(__dirname,'app.js')),'text/javascript')
  }
  if(req.method!=='POST'||!['/review','/ticket'].includes(url))return send(404,{release:false})
  if(req.headers['content-type']!=='application/json')throw Error()
  let raw='';req.setEncoding('utf8')
  for await(const s of req){raw+=s;if(raw.length>2048)throw Error()}
  const obj=JSON.parse(raw), {id,answers}=obj
  const c=cases.find(x=>x.id===id)
  if(!c||Object.keys(obj).length!==2||!answers||typeof answers!=='object'||Array.isArray(answers)||Object.keys(answers).some(k=>!keys.includes(k)||typeof answers[k]!=='string'))throw Error()
  const result=evaluate(c,answers)
  if(url==='/review')return send(200,result)
  if(result.decision==='ask')return send(409,result)
  return send(200,{version:'R1.1',board:'R1',scope:'虚构练习 · 待签认 · 不放行',created:new Date().toISOString(),record:c,answers,...result})
 }catch{return send(400,{decision:'ask',release:false,signature:null,actions:[],points:null})}
})
if(require.main===module)server.listen(Number(process.argv[2]||3000),process.argv[3]||'127.0.0.1')
module.exports={evaluate}
