'use strict';
// Read-only explicit host draft viewer. There is no operation or ticket handler.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const statuses=new Set(['blocked-needs-clarification','blocked-invalid-facts']);
const flat=x=>x&&typeof x==='object'&&!Array.isArray(x);
const safe={release:false,reviewRequired:true,signature:null,ticketIssued:false,actions:[],board:{reference:null,release:false},points:null};
const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function safeFile(filename,kind,dir){
 if(typeof filename!=='string'||!filename||filename.includes('\0'))throw Error('invalid explicit file');
 const file=path.resolve(filename),parent=fs.realpathSync(path.dirname(file));
 if(dir&&parent!==dir)throw Error('note must be in pending directory');
 if(kind==='note'&&path.basename(file)!=='operator-note.txt')throw Error('only explicit operator-note.txt supported');
 if(kind==='pending'&&path.extname(file).toLowerCase()!=='.json')throw Error('pending must be JSON');
 const resolved=path.join(parent,path.basename(file)),limit=kind==='note'?16000:250000;
 const read=()=>{
   if(fs.realpathSync(parent)!==parent)throw Error('parent changed');
   const before=fs.lstatSync(resolved);
   if(!before.isFile()||before.isSymbolicLink()||before.size>limit||fs.realpathSync(resolved)!==resolved)throw Error('not regular explicit file');
   const fd=fs.openSync(resolved,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
   try{
    const st=fs.fstatSync(fd);
    if(!st.isFile()||st.size>limit||st.dev!==before.dev||st.ino!==before.ino||fs.realpathSync(resolved)!==resolved)throw Error('not regular file or file changed');
    const buf=Buffer.alloc(limit+1);let read=0;
    while(read<buf.length){const n=fs.readSync(fd,buf,read,buf.length-read,null);if(!n)break;read+=n;}
    if(read>limit)throw Error('oversized');return buf.subarray(0,read);
   }finally{fs.closeSync(fd);}
 };
 const bytes=read();return {file:resolved,parent,bytes,hash:sha(bytes),read};
}
function readPending(filename){
 const f=safeFile(filename,'pending'),pending=JSON.parse(decode(f.bytes));
 if(!flat(pending)||pending.schema!=='retest-host-draft-v1')throw Error('not a host draft');
 return {...f,pending};
}
function ensureBlocked(p){
 if(!statuses.has(p.status)||p.release!==false||p.reviewRequired!==true||p.signature!==null||p.ticketIssued!==false||
 !Array.isArray(p.actions)||p.actions.length!==0||!flat(p.board)||p.board.reference!==null||p.board.release!==false||p.import!==null||p.inspection!==null)
 throw Error('clarification-only host draft required');
 return p;
}
function noteQuestions(text){
 const pieces=(text.match(/[^。！？!?\r\n]+(?:[。！？!?]+|$)|[。！？!?]+/g)||[]).map(x=>x.trim()).filter(Boolean);
 const actual=pieces.filter(q=>/[?？]$/.test(q)&&q.length<=2000);
 return {questions:actual.slice(0,12),omitted:pieces.length-Math.min(actual.length,12)};
}
const fields={initial:'异常初测及原路',backup:'另一通道资格',reference:'参考件身份及正常依据',cross:'异常件在另路复测',reference_original:'参考件回原路复测'};
function view(p,note){
 const rec=flat(p.sourceRecord)&&typeof p.sourceRecord.id==='string'&&typeof p.sourceRecord.text==='string'&&p.sourceRecord.text.length<=6000?p.sourceRecord:null;
 const raw=flat(p.candidateFacts)&&rec&&p.candidateFacts.id===rec.id?p.candidateFacts:null;
 const evidence=Object.entries(fields).map(([key,label])=>{
  const f=raw&&flat(raw[key])?raw[key]:null,quote=f?.quote;
  const exact=typeof quote==='string'&&quote.trim()&&rec&&rec.text.includes(quote);
  return {label,unresolved:!f||f.id===null||f.channel===null||['unknown','conflict'].includes(f.state)||!exact,quote:exact?quote:null};
 });
 return {rec,evidence,...noteQuestions(note||''),error:p.status==='blocked-invalid-facts'?'宿主事实格式或引文未通过核验。':'身份证据、通道或原文存在待澄清项。'};
}
function render(v){
 const source=v.rec?'<p class="label">记录编号：'+escape(v.rec.id)+'</p><blockquote>'+escape(v.rec.text)+'</blockquote>':'<p>当前拒绝文件未保存可核对原话；请联系原记录提供者或重新取得原交班。不推断原话，不读取其他文件。</p>';
 const questions=v.questions.length?'<ol>'+v.questions.map(q=>'<li>'+escape(q)+'</li>').join('')+'</ol>':'<p>未提供可逐字展示的问句。请向交班经办人核实原记录中的身份、通道与复测记录；不编造针对性问句。</p>';
 const evidence='<ul>'+v.evidence.map(e=>'<li><b>'+escape(e.label)+'</b> '+(e.unresolved?'<span class="warn">待核实</span>':'<span>仅有逐字引文，未验证含义</span>')+(e.quote?'<blockquote>'+escape(e.quote)+'</blockquote>':'<p>无可逐字对齐的引文；不展示错误引文。</p>')+'</li>').join('')+'</ul>';
 return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>交班澄清 · 不派测</title><style>body{font:16px/1.5 system-ui;max-width:560px;margin:auto;padding:14px 16px 28px;color:#162f3b}header{background:#683d12;color:white;padding:14px;border-radius:12px}h1{font-size:23px;margin:4px 0}h2{font-size:18px}section{margin:12px 0;border-bottom:1px solid #d8e0e0;padding-bottom:10px}blockquote{margin:6px 0;padding:6px 10px;border-left:3px solid #879c9c;background:#eff5f5;white-space:pre-wrap;overflow-wrap:anywhere}li{overflow-wrap:anywhere;margin:6px 0}.label,.small{font-size:13px;color:#52636a}.warn{font-weight:700;color:#914c00}ol,ul{padding-left:23px}summary{cursor:pointer;font-weight:600;min-height:40px}footer{font-weight:700;color:#683d12}</style></head><body><header><h1>需要澄清 · 不得派测</h1><p>'+escape(v.error)+'</p></header><section><h2>原交班</h2>'+source+'</section><section><h2>需要联系经办人的问题</h2><p class="warn">宿主原话、未经独立验证，非操作指令</p><p class="small">问句来自启动时显式提供的同目录 operator-note.txt；可由人或模型写，本页不证明作者身份、不验证问句事实。</p>'+questions+(v.omitted?'<p class="small">另有 '+v.omitted+' 个非问句或超出限制片段未展示，不作为操作指令。</p>':'')+'</section><details open><summary>候选疑点与原文证据（只展示逐字匹配）</summary>'+evidence+'</details><footer>待澄清 · 不提供测点 · 不生成或下载小票 · 未签认 · 不放行</footer></body></html>';
}
function createServer(filename,noteFilename){
 const f=readPending(filename),p=ensureBlocked(f.pending);
 const n=noteFilename?safeFile(noteFilename,'note',f.parent):null;
 const html=render(view(p,n?decode(n.bytes):null));let invalidated=false;
 const server=http.createServer((req,res)=>{
  const send=(code,data,type='application/json')=>{
   res.writeHead(code,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",'Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'});
   res.end(type==='application/json'?JSON.stringify(data):data);
  };
  const fail=(code,error)=>send(code,{error,...safe});
  if(req.headers.host!=='127.0.0.1:'+server.address()?.port)return fail(403,'仅允许直接访问本机澄清入口');
  if(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)return fail(403,'拒绝跨来源请求');
  if(req.method!=='GET'||!['/','/health'].includes(req.url))return fail(405,'只读澄清入口；没有派测、小票或文件读取接口');
  try{if(invalidated||sha(f.read())!==f.hash||n&&sha(n.read())!==n.hash)throw Error('source changed');}
  catch{invalidated=true;return fail(409,'启动时原件已变更；旧页面全部失效，请重新开启澄清入口');}
  if(req.url==='/health')return send(200,{status:p.status,view:'clarification-only',...safe});
  return send(200,html,'text/html');
 });
 return server;
}
function portArg(x,def=3013){const p=Number(x??def);if(!Number.isInteger(p)||p<1||p>65535)throw Error('invalid port');return p;}
function command(args){
 if(args.length<1||args.length>3)throw Error('node mobile/blocked-review.cjs pending.json [operator-note.txt] [port]');
 const hasPortOnly=args.length===2&&/^\d+$/.test(args[1]);
 const note=hasPortOnly?undefined:args[1],port=portArg(hasPortOnly?args[1]:args[2]);
 createServer(args[0],note).listen(port,'127.0.0.1',()=>console.log('Clarification only: http://127.0.0.1:'+port+'/'));
}
if(require.main===module){try{command(process.argv.slice(2));}catch(e){console.error('Blocked: '+e.message);process.exitCode=2;}}
module.exports={createServer,readPending,ensureBlocked,portArg};
