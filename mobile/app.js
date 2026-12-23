'use strict'
const $=x=>document.getElementById(x)
let cases,c,a,epoch=0,url,steps
const names=['晨班','中班','交班','换路 1','换路 2','换路 3','记录缺失','工况变更','参考件','资格待查']
const words={valid:'当时及当前有效',normal:'独立实测正常',done:'已复测',missing:'明确未做',plan:'仅有计划',unknown:'未知',doubt:'需核实',A:'A 路',B:'B 路'}
const keys=['origin','backup','reference','cross','back']
function setup(){
 const {s,r,o,alt,q,cross,back,eligible,normal}=c
 steps=[
 [s+' 初测原路','核对件号，选择原通道',q[0],o],
 [alt+' 路资格','核对 '+alt+' 路的有效工况',q[1]+(cross==='done'?'。'+q[3]:''),eligible?'valid':'unknown',eligible?(cross==='done'?'确认测量时及当前有效':'确认当前实测正常'):'确认资格未知'],
 [r+' 参考件','核对 '+r+' 的正常依据',q[2],normal?'normal':'unknown',normal?'确认独立实测正常':'确认状态未知'],
 [s+' → '+alt+' 路','异常件 '+s+' → '+alt+' 路',q[3],cross],
 [r+' → '+o+' 路','参考件 '+r+' → '+o+' 路',q[4].startsWith('随后')?q[2]+'，'+q[4]:q[4],back]]
 if(cross!=='done')words.valid='当前有效'
 else words.valid='当时及当前有效'
}
function put(i,value){
 if(value)a[keys[i]]=value
 else delete a[keys[i]]
 if(i===0&&value!==c.o)a=value?{origin:value}:{}
 draw()
}
function wipe(){
 epoch++
 if(url)URL.revokeObjectURL(url)
 url=null
 $('receipt').hidden=true;$('receipt').replaceChildren()
 $('issue').replaceChildren()
}
function draw(preferred=-1){
 wipe()
 const idx=preferred>=0?preferred:keys.findIndex(k=>!a[k])
 const mismatch=keys.findIndex((k,i)=>a[k]&&a[k]!==steps[i][3])
 const active=mismatch>=0?mismatch:idx
 $('overview').className=''
 $('overview').innerHTML='<div class="line"><strong id="progress"></strong><small>'+c.s+' 异常件　'+c.r+' 参考件</small></div><div id="meter">'+keys.map((k,i)=>'<i class="'+(a[k]===steps[i][3]?'ok':'')+'"></i>').join('')+'</div><h1 id="title"></h1><p id="hint"></p>'
 const left=steps.filter((s,i)=>a[keys[i]]!==s[3])
 $('progress').textContent='已核对 '+(5-left.length)+' / 5'
 $('list').replaceChildren()
 steps.forEach(([label,,q,v],i)=>{
  const k=keys[i],b=document.createElement('button'),ok=a[k]===v
  b.id='row'+i;b.className='row '+(ok?'checked ':'')+(active===i?'active':'')
  b.innerHTML='<span>'+(ok?'✓':i+1)+'</span><span>'+label+'</span><small>'+(ok?words[v]:a[k]?'请核实':active===i?'当前项':'待核对')+' ›</small>'
  b.disabled=mismatch>=0&&mismatch!==i
  b.onclick=()=>{if(active!==i&&mismatch<0){delete a[k];draw(i)}window.scrollTo(0,0)}
  $('list').append(b)
 })
 $('current').hidden=true
 if(mismatch>=0){
  $('overview').className='warn'
  $('title').textContent='请核实'+steps[mismatch][0]
  $('hint').textContent='与原话不一致，暂不派测。请对照引文，无法确认时联系经办人。'
  present(mismatch);return
 }
 if(idx>=0){present(idx);return}
 $('title').textContent='正在核验交班依据…'
 $('hint').textContent='尚未生成小票'
 review(epoch)
}
function present(i){
 const [,title,q,v,button]=steps[i]
 const left=steps.filter((s,j)=>j!==i&&a[keys[j]]!==s[3])
 if(!a[keys[i]]){
  $('title').textContent=title
  $('hint').textContent=left.length?'还需核对 '+(left.length+1)+' 项 · 接下来核对 '+left[0][0]:'最后一项 · 请对照原话确认'
 }
 $('current').hidden=false
 $('current').innerHTML='<div class="tag">交班原话　/　'+steps[i][0]+'</div><p class="quote">'+q+'</p><div class="actions" id="choices"></div>'
 if(i===0){
  $('choices').innerHTML='<label for="origin">原通道</label><select id="origin"><option value="">请选择</option><option value="A">A 路</option><option value="B">B 路</option></select>'
  $('origin').value=a.origin||''
  $('origin').onchange=e=>put(i,e.target.value)
 }else{
  $('choices').innerHTML='<button id="confirm" class="main" style="flex:3">'+(button||(v==='plan'?'仅有计划，待核实':v==='unknown'?'确认执行情况未知':'确认'+words[v]))+'</button><button id="doubt">有疑问</button>'
  $('confirm').onclick=()=>put(i,v)
  $('doubt').onclick=()=>put(i,'doubt')
 }
}
async function post(route){
 const res=await fetch('/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:c.id,answers:a})})
 if(!res.ok)throw Error()
 return res.json()
}
async function review(n){
 try{
  const d=await post('review')
  if(n!==epoch)return
  if(d.decision==='ask'){
   $('overview').className='warn';$('title').textContent=d.questions.join(' ')
   $('hint').textContent='联系经办人补证 · 暂不派测，不出测点或小票';return
  }
  $('progress').textContent='核对完成 5 / 5'
  $('overview').className='done'
  $('title').textContent=d.decision==='stop'?'两项已测，停止追加':'只补 '+d.actions[0].id+' → '+d.actions[0].channel+' 路'
  $('hint').textContent=d.decision==='stop'?'已测不代表测得正常。保留记录，不判断故障。':(d.actions[0].id===c.s?c.r+' → '+c.o:c.s+' → '+c.alt)+' 路已测，不重复。'+(d.points?'R1 静态参照 '+d.points.pins.join('/')+' · '+d.points.probes.join('/'):'图纸未核实，不提供测点。')
  $('receipt').hidden=false
  $('receipt').innerHTML='<div class="tag">待签认小票</div><p id="phase">尚未生成 · 未发起下载</p><button id="make" class="main">生成小票</button>'
  $('make').onclick=()=>make(n)
 }catch{
  if(n!==epoch)return
  $('title').textContent='核验未成功';$('hint').textContent='未派测，未生成小票。'
  $('issue').innerHTML='<button>重新核验</button>';$('issue').firstChild.onclick=draw
 }
}
async function make(n){
 $('make').disabled=true;$('phase').textContent='正在生成…'
 try{
  const t=await post('ticket')
  if(n!==epoch)return
  url=URL.createObjectURL(new Blob([JSON.stringify(t,null,2)],{type:'application/json'}))
  $('make').remove()
  $('phase').textContent='小票已生成 · 未发起下载'
  const link=document.createElement('a')
  link.className='main';link.id='download';link.href=url;link.download='R1.1-'+c.s+'-'+c.r+'.json';link.textContent='下载小票'
  link.onclick=()=>{$('phase').textContent='小票已生成 · 已发起下载';link.textContent='再次下载同一张小票';$('tip').textContent='请在浏览器下载列表核对文件是否保存。'}
  $('receipt').append(link, Object.assign(document.createElement('small'),{id:'tip',textContent:'修改核对项后需重新生成。'}))
 }catch{if(n===epoch){$('phase').textContent='生成失败，请重试';$('make').disabled=false}}
}
async function init(){
 cases=await (await fetch('/cases')).json()
 c=cases.find(t=>location.pathname==='/study/'+t.id)||cases[0]
 a={};setup()
 cases.forEach(t=>$('choose').add(new Option(String(t.id).padStart(2,'0')+' · '+names[t.id-1]+' '+t.s,t.id)))
 $('choose').value=c.id
 $('choose').onchange=e=>location.assign('/study/'+e.target.value)
 $('next').href='/study/'+(c.id%cases.length+1)
 $('source').querySelector('p').textContent=c.source
 draw()
}
init().catch(()=>$('overview').textContent='交班读取失败，请刷新页面。')
