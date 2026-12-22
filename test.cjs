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
console.log(count,'项软件断言通过');
