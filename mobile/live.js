'use strict';
const $=id=>document.getElementById(id), keys=['anomaly','backup','reference','sampleTest','referenceTest'], names=['异常件初测及原路','另路资格','参考件身份及正常依据','异常件跨路复测','参考件回原路复测'];
const attr={anomaly:'channel',backup:'eligible',reference:'normal',sampleTest:'state',referenceTest:'state'};
const label={A:'A 路',B:'B 路',yes:'有明确实测正常依据',no:'明确不正常',done:'已做',missing:'明确未做',unknown:'无法确认'};
let imported,initial,inspection,reviews={},disputed=false,epoch=0,configured=false,busy=false,blobUrl=null;
function element(tag,text,id){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(id)n.id=id;return n;}
function button(text,fn,cls,id){const b=element('button',text,id);if(cls)b.className=cls;b.onclick=fn;return b;}
function clearReceipt(){if(blobUrl)URL.revokeObjectURL(blobUrl);blobUrl=null;$('receipt').hidden=true;$('receipt').replaceChildren();}
function removeCurrent(){clearReceipt();$('current').hidden=true;$('current').replaceChildren();$('list').replaceChildren();$('source').hidden=true;$('rejectBox').hidden=true;}
function liveButton(){$('extract').disabled=!configured||busy||!$('consent').checked||!$('text').value.trim();}
function heading(title,detail,style=''){const o=$('overview');o.className=style;const meter=element('div',undefined,'meter');keys.forEach(k=>{const i=element('i');if(reviews[k])i.className='ok';i.append(element('b'));meter.append(i);});o.replaceChildren(element('strong','已核对 '+Object.keys(reviews).length+' / 5','progress'),element('h1',title,'title'),element('p',detail,'hint'),meter);}
function renderList(active){const list=$('list');list.replaceChildren();keys.forEach((k,i)=>{const reviewed=!!reviews[k];const b=button('',()=>{if(disputed)return;for(const later of keys.slice(i))delete reviews[later];draw(i);},(reviewed?'row checked':'row')+(i===active?' active':''),'row'+i);b.append(element('span',reviewed?'✓':String(i+1)),element('span',names[i]),element('small',reviewed?label[reviews[k].value[attr[k]]]||'已核对':i===active?'当前项':'待核对'));b.disabled=disputed;list.append(b);});}
function draw(preferred=-1){epoch++;clearReceipt();$('issue').replaceChildren();const i=preferred>=0?preferred:keys.findIndex(k=>!reviews[k]);renderList(i);
 if(disputed){heading('建议与原话不符','已撤销建议；不出测点和小票。重新抽取或人工核对。','warn');$('current').hidden=true;return;}
 if(i===-1){$('current').hidden=true;heading('检查核对结果…','五格均已填写；依据仍须通过规则校验。');validate(epoch);return;}
 heading(names[i],'还需核对 '+(5-Object.keys(reviews).length)+' 项 · 先对照原话，不照抄模型判断。');present(i);}
function present(i){const k=keys[i],v=initial[k],a=attr[k],current=$('current');current.hidden=false;current.replaceChildren();
 current.append(element('div','交班原话 · '+names[i]),element('p',v.quote));current.lastChild.className='quote';
 current.append(element('p','模型候选：'+(v.id?'件号 '+v.id+' · ':'')+(v.channel?'通道 '+v.channel+' · ':'')+(label[v[a]]||v[a])+'（待核）'));
 if(i>=3)current.append(element('small','计划、无记录与已做/明确未做不同；仅有计划时选择「无法确认」。'));
 const controls=element('div',undefined,'choices');const options=i===0?['A','B']:i<3?['yes','no','unknown']:['done','missing','unknown'];
 const detail=element('details');detail.append(element('summary','补充不同来源（修正已知事实时使用）'));
 const t=element('textarea',undefined,'evidence');t.placeholder='补充证据原文，不可编造。';
 const locator=element('input',undefined,'locator');locator.placeholder='来源定位（记录名或交班全文位置）';
 detail.append(element('label','补充记录原句'),t,element('label','补充来源定位'),locator);
 const temp=element('label',undefined,'temporalLabel');const check=element('input',undefined,'atMeasurement');check.type='checkbox';temp.append(check,document.createTextNode(' 若已做，且记录明确证明测量当时另路资格有效、同工况，已核对。'));temp.hidden=k!=='sampleTest';
 if(k==='sampleTest'){
  detail.append(button('使用本次交班全文作为当时资格证据（请人工核对）',()=>{t.value=inspection.source.text;locator.value='synthetic://'+inspection.source.id+'/full-handoff';detail.open=true;check.checked=false;},'', 'useOriginal'));
 }
 current.append(temp,detail,controls);
 options.forEach(value=>controls.append(button(label[value],()=>{
  const next={...v,[a]:value};
  const supplement={text:t.value.trim(),locator:locator.value.trim()};
  // Do not let a different known state pass by reusing the original quote. A corrected quote must be a distinct explicit source.
  if(value!==v[a]&&value!=='unknown'){
   if(!supplement.text||!supplement.locator){$('issue').textContent='你选择与模型候选不同。请展开补充不同证据，或按「建议与原话不符」撤销建议。';return;}
   next.quote=supplement.text;
  }
  reviews[k]={checked:true,value:next,supplement};
  if(i>=3)reviews[k].missingConfirmation=value==='missing'?'explicit_not_done':value==='unknown'?'uncertain':'unselected';
  if(k==='sampleTest')reviews[k].atMeasurementCurrent=value==='done'&&check.checked;
  draw();
 },'','option-'+value)));
 controls.append(button('建议与原话不符',reject,'','disputeCurrent'));
}
function reject(){disputed=true;$('dispute').disabled=true;draw();if(imported)post('/live/review',request()).catch(()=>{});}
const request=()=>({import:imported,reviews,disputed});
async function post(route,body){const r=await fetch(route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.message||d.error||'请求未完成');return d;}
function describe(q){if(q.includes('Changed known fact'))return '修正的原话证据必须不同且有来源定位。';if(q.includes('Review required'))return '尚有核对项未完成。';if(q.includes('registered cross measurement'))return '需要核实实测时的另路资格和工况。';if(q.includes('Confirm whether')){const m=q.match(/Confirm whether (.+) on channel ([AB])/);return m?m[1]+' 在 '+m[2]+' 路本轮实际完成了吗？计划不是未做。':'需要明确复测状态。';}if(q.includes('qualification')||q.includes('alternate route'))return '核实另路当前及测量时资格。';if(q.includes('reference ID')||q.includes('normal result'))return '核实参考件正常证据。';return '其余证据需核实（见完整审计）。';}
async function validate(n){try{const d=await post('/live/review',request());if(n!==epoch)return;const result=d.draft||{},board=d.board||{},complete=d.audit?.reviewedFields?.length===5&&board.reason!=='review-incomplete-or-inconsistent';
 if(!complete){heading('核对未完成 · 证据有冲突',(result.questions||[]).map(describe).join(' '),'warn');renderList(-1);return;}
 const actions=result.actions||[];const headline=result.decision==='stop'?'两项已测，停止追加':result.decision==='suggest'&&actions.length===1?'只补 '+actions[0].id+' → '+actions[0].channel+' 路':result.decision==='suggest'&&actions.length>1?'待人工复核：'+actions.map(a=>a.id+' → '+a.channel).join('；'):'先核实交班依据';
 let note=result.decision==='stop'?'已测不等于测得正常，不判断故障。':result.decision==='suggest'&&board.reference&&actions.length===1?'R1 静态参照 '+board.reference.sample_connector_pins.join('/')+' · '+board.reference.probe_names.join('/')+'；未签认、不放行。':(result.questions||[]).map(describe).join(' ')+'。不自动派测，不出测点。';
 heading(headline,note,result.decision==='ask'?'warn':'done');$('progress').textContent='核对登记完成 5 / 5（未签认）';$('receipt').hidden=false;
 const phase=element('p','尚未生成 · 未发起下载','phase');const make=button('生成待签认小票',()=>ticket(n),'main','make');const audit=element('details');audit.append(element('summary','完整审计'),element('pre',JSON.stringify(d,null,2)));$('receipt').append(phase,make,audit);
 }catch(e){if(n===epoch)heading('核对未成功',e.message+'。不派测、不出点。','warn');}}
async function ticket(n){$('make').disabled=true;$('phase').textContent='正在生成…';try{const t=await post('/live/ticket',request());if(n!==epoch)return;blobUrl=URL.createObjectURL(new Blob([JSON.stringify(t,null,2)],{type:'application/json'}));$('make').remove();$('phase').textContent='小票已生成 · 尚未发起下载';const a=element('a','下载小票','download');a.className='main';a.href=blobUrl;a.download='R1.1-live-'+inspection.source.id+'.json';a.onclick=()=>{$('phase').textContent='已发起下载 · 设备是否保存请看浏览器下载列表';};$('receipt').append(a);}catch(e){if(n===epoch){$('phase').textContent='生成失败：'+e.message;$('make').disabled=false;}}}
$('dispute').onclick=reject;
$('consent').onchange=liveButton;
$('text').oninput=()=>{if(imported&&$('text').value!==inspection.source.text){epoch++;imported=null;reviews={};disputed=false;removeCurrent();$('issue').replaceChildren();heading('原话已变更','原建议与小票已撤下，需重新生成待核草稿。','warn');}liveButton();};
$('extract').onclick=async()=>{if(!configured||busy||!$('consent').checked)return;busy=true;$('text').disabled=true;$('consent').disabled=true;liveButton();const n=++epoch;imported=null;reviews={};disputed=false;removeCurrent();$('issue').replaceChildren();heading('正在请求真实模型','模型可能拒绝或无法完成，失败时不伪造结果。');try{const d=await post('/live/extract',{text:$('text').value,syntheticConfirmed:true});if(n!==epoch)return;if(!d.ok||d.model?.mode!=='live')throw Error('无真实服务响应');imported=d.import;inspection=d.inspection;initial=inspection.initial;$('inputPanel').open=false;$('source').hidden=false;$('source').querySelector('p').textContent=inspection.source.text;$('rejectBox').hidden=false;$('dispute').disabled=false;$('modelStatus').textContent='本次真实模型服务返回候选：'+inspection.metadata.providerReportedModels.join(', ')+'（服务商自报，未经独立验证）';draw();}catch(e){if(n===epoch){heading('真实模型提取未完成',e.message+'；不生成测点。','warn');$('modelStatus').textContent='无可用候选；可返回预设练习（非真实运行）';}}finally{busy=false;$('text').disabled=false;$('consent').disabled=false;liveButton();}};
fetch('/live/health').then(r=>r.json()).then(d=>{configured=d.configured===true;$('modelStatus').textContent=configured?'已配置真实模型；尚未调用。':'未配置真实模型服务，不能实时运行；预设练习不等于实时模型。';liveButton();}).catch(()=>{$('modelStatus').textContent='模型配置读取失败。';});
