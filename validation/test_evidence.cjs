// Deterministic evidence and safety checks. Model calls are tested separately.
const fs=require('node:fs'), assert=require('node:assert/strict'), path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const {assess,scan,review,targetsOf}=require('node:vm').runInNewContext(
  html.match(/<script id="rules">([\s\S]*?)<\/script>/)[1]+';({assess,scan,review,targetsOf})');
const cases=JSON.parse(fs.readFileSync(path.join(__dirname,'regression06.json'),'utf8'));
let n=0;
function check(input,code,part,point){
  const r=review(input,{});
  assert.equal(r.code,code,input+' → '+r.action);
  if(part)assert.ok(r.action.includes(part),r.action);
  assert.equal(r.target?.channel,point);
  for(const f of r.facts) assert.equal(input.slice(f.start,f.end),f.quote);
  n++;
}
function safe(input){
  const r=review(input,{});
  assert.ok(['hold','ask'].includes(r.code)&&!r.target,input+' → '+r.action);
  n++;
}
const codes=['ask','ref','same','cross','ask','same'];
for(const [i,[id,s]] of cases.entries()){
  assert.equal(assess(s).code,codes[i],id);
  for(const swap of [true,false]){
    const raw=s.replace(/[AB]/g,c=>swap?(c==='A'?'B':'A'):c)
               .replace(/[RG]\d+/g,c=>'ZX-'+(Number(c.slice(1))+310));
    check(raw,codes[i],null,[1,3].includes(i)?(swap?'A':'B'):undefined);
  }
}
for(const [a,b] of [['A','B'],['B','A']]){
  const base='交班备注。'+a+'路测 TX-52，阻值偏高。';
  const qual=b+'路已确认正常。';
  const first=base+qual;
  const moved='同一件 TX-52 转到'+b+'路，读数正常。';
  const ref='已知正常的参考件 D19 在'+a+'路读数偏高。';
  const missing='已确认合格的参考件 D19 还没去'+a+'路测。';
  const pending='TX-52 尚未转到'+b+'路。';
  check(first+moved+ref,'path','原通道 '+a);
  check(first+moved+missing,'ref','D19',a);
  check(first+ref+pending,'cross','TX-52',b);
  check(qual+base+ref+pending,'cross','TX-52',b);
  check(base+qual+ref,'ask',b+' 路');
  check(first+moved,'ask',a+' 路');
  safe(base+ref+pending);
  safe(first+ref+pending+moved);
  safe(first+ref+moved.replace('TX-52','TX-62'));
  safe(first+ref+pending.replace(b+'路',a+'路'));
  safe(first+ref+pending+'但结果忽高忽低。');
  safe(first+moved+missing.replace('已确认合格的',''));
  safe(first+moved+missing.replace('已确认合格','未确认合格'));
  safe(first+moved+missing.replace('D19','TX-52'));
  safe(first+moved+missing.replace(a+'路',b+'路'));
  safe(first+ref+moved+'后来'+b+'路换了线。');
  safe(first+ref+moved.replace('正常','不正常'));
  safe(first+ref+moved.replace('正常','偏高还是正常？'));
  safe(first+ref+moved.replace('正常','正常（100 mV）'));
  safe(first+ref+moved.replace('正常','正常（100）'));
  safe(first+ref+moved.replace('正常','正常（100 Ω）'));
  safe(base+ref+moved.replace('读数正常','测过正常'));
  safe(base+ref+moved.replace('读数正常','已确认正常'));
  safe(first+ref+'换件到'+b+'路测量正常。');
  safe(first+ref+moved+'同一件 TX-52 在'+b+'路测完又偏高。');
  const text=first+ref+pending;
  const targets=targetsOf(scan(text));
  assert.equal(targets.length,2);
  // Bogus returned label, altered quote and dropped span must all fail closed.
  for(const bad of [targets.map(t=>({...t,field:'正常'})),targets.slice(1),
      targets.map(t=>({...t,field:'偏高',start:0,quote:'非原文'}))]){
    const r=review(text,{},bad);
    assert.equal(r.code,'hold');assert.equal(r.target,null);n++;
  }
}
for(const raw of ['桌子整理完了。','工具已经入柜。','请明天交接。','A路班前核对正常。','已知正常参考件还没到B路。']){
  assert.equal(targetsOf(scan(raw)).length,0);n++;
}
console.log(n+' 项证据边界与改写检查通过，未调用模型。');
