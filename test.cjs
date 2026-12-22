const fs=require('node:fs'),assert=require('node:assert/strict');
const {examples,assess}=require('node:vm').runInNewContext(
  fs.readFileSync('index.html','utf8').match(/<script id="rules">([\s\S]*?)<\/script>/)[1]+';({examples,assess})');
let count=0;
function verify(s,code){
  const r=assess(s);
  assert.equal(r.code,code,s);
  count++;
  return r;
}
examples.forEach((s,i)=>console.log(i+1,verify(s,['cross','same','ask','path','sample'][i]).action));
for(const [a,b] of [['A','B'],['B','A']]){
  const start='S12在'+a+'通道偏高。',x='S12在已核正常的'+b+'通道',y='已知正常参考件在'+a+'通道';
  verify(start,'cross');
  for(const u of ['正常','偏高']){
    verify(start+x+u,'ref');
    verify(start+y+u,'cross');
    for(const v of ['正常','偏高']){
      for(const tail of [[x+u,y+v],[y+v,x+u]])verify(start+tail.join('。'),u===v?'same':u==='正常'?'path':'sample');
    }
  }
  for(const tail of ['换件重测了',x+'不正常',x+'偏高？',y+'正常。'+y+'偏高',x+'正常。'+x+'正常',x+'读数不稳定',x.replace('12','13')+'正常',x.replace('已核正常的','')+'偏高',x.replace(b,a)+'正常',y.replace(a,b)+'正常',y+'偏高。换到已核正常的'+b+'通道正常','S12还没拿去已核正常的'+b+'通道测。'+x+'正常',x+'正常。'+y+'偏高。但结果不稳']) verify(start+tail,'hold');
}
assert.equal(verify('S23在A通道偏高（123.4 Ω）','cross').observations[0].value,'123.4Ω');
for(const s of ['','S23在A通道（123 Ω）','S01在A通道正常','换件还是高'])verify(s,'ask');
// Synthetic fixtures only. No production defaults.
const demo={A:[98,102,197,203],B:[99,101,198,202]};
function run(raw,expected,bands={},fields=null){
  const r=assess(raw,bands,fields);
  assert.equal(r.code,expected,raw);
  count++;
  return r;
}
const mixed='S01在A通道偏高（200 Ω），S01在已核正常的B通道正常（100 mV），已知正常参考件在A通道偏高（200 Ω）';
const valid=mixed.replace('mV','Ω');
const reversed='S01在A通道偏高（100Ω），S01在已核正常的B通道正常（200Ω），已知正常参考件在A通道偏高（100Ω）';
assert.match(run(mixed,'hold',demo).action,/单位/);
assert.match(run(reversed,'hold',demo).action,/判级/);
run(valid,'path',demo);
run(valid,'hold');
run(reversed,'hold');
run(valid,'hold',{A:demo.A});
run(valid,'hold',{A:demo.A,B:[99,101,101,202]});
run(valid,'hold',{A:demo.A,B:[100,NaN,198,202]});
run(valid.replace('100 Ω','102 Ω'),'hold',demo);
run(valid.replace('100 Ω','199 Ω'),'hold',demo);
run(valid.replace('200 Ω','150 Ω'),'hold',demo);
run(valid.replace('（100 Ω）',''),'hold',demo);
run(valid.replaceAll('Ω','kΩ'),'hold',demo);
run(valid.replace('200 Ω','200 V'),'hold',demo);
run(valid.replace('（100 Ω）','100 mV'),'hold',demo);
run('S01在A通道偏高（100Ω）','hold',demo);
for(const [a,b] of [['A','B'],['B','A']]){
  const start='S01在'+a+'通道偏高，';
  const oral='同件换 '+b+' 正常、只缺参考件回 '+a;
  for(const s of [oral,start+oral]){
    const r=run(s,'ref');
    assert.ok(r.action.includes('参考件 → '+a)&&!r.action.includes('优先'));
    assert.equal(r.evidence,s);
    assert.equal(r.observations.at(-2).qualified,false);
  }
  run(start+oral.replace('回 '+a,'回 '+b),'hold');
  run(start+oral+'。已知正常参考件在'+a+'通道偏高','hold');
  run(start+'同件换'+b+'正常，已知正常参考件在'+a+'通道偏高','hold');
  const raw=start+'同件转到已核正常的'+b+'通道正常，已知正常参考件回'+a+'偏高';
  const fields=raw.split('，').map((quote,i)=>({quote,field:['待测件'+a+'偏高','待测件'+b+'正常','参考件'+a+'偏高'][i]}));
  run(raw,'hold');
  run(raw,'path',{},fields);
  run(raw,'hold',{},fields.slice(0,2));
  run(raw,'hold',{},fields.toReversed());
  run(raw,'hold',{},fields.with(1,{...fields[1],field:'参考件'+b+'正常'}));
  run(raw.replace('已核正常的',''),'hold',{},fields);
  run(raw,'hold',{},fields.with(1,{...fields[1],field:'待测件'+b+'偏高'}));
}
assert.equal(run(mixed,'hold',demo).observations[1].value,'100mV');
run('S01在A通道偏高，只缺参考件回A','hold');
console.log(count,'项软件用例通过，含原 62 项');
