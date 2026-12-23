// Local, curated synthetic handoffs. Only literal, source-bound quotes are displayed.
const base=[
 ['K36','P52','A','done','plan',
 ['晨班，K36 在 A 路初测偏高','08:10 复核 B 路正常','参考件 P52 本轮独立实测正常','08:16 K36 已在 B 路复测，期间及此后工况没变','便签写着“午前安排 P52 回 A 路复测”，交班时联系不到经办人，执行情况没核实']],
 ['H73','C28','B','done','done',
 ['中班，H73 在 B 路初测读数跳动','14:05 确认 A 路实测正常','参考件 C28 本轮独立实测正常','14:12 H73 在 A 路完成复测，工况保持至交班','随后已在 B 路复测']],
 ['V62','N45','B','missing','done',
 ['V62 在 B 路初测偏低','A 路本轮实测正常，此后工况未变','参考件 N45 本轮独立实测正常','当班人确认 V62 本轮尚未在 A 路复测','N45 已在 B 路完成本轮复测']]
]
const swaps=[['D94','W17'],['M85','F39'],['U57','L82']]
const cases=[]
function add(s,r,o,cross,back,q,eligible=true,normal=true){
 const [a,b,c,d,e]=q
 const source=(e.startsWith('随后')?[a,c+'，'+e,b+'，'+d]:[a,...(a.startsWith('晨班')?[b+'，'+d,c]:[b,c,d]),e]).join('。')+'。'
 const alt=o==='A'?'B':'A'
 if(!a.includes(s)||!a.includes(o)||!b.includes(alt)||!c.includes(r)||!d.includes(s)||!d.includes(alt)||!e.includes(o)||s===r||!q.every(t=>source.includes(t)))throw Error('Source mismatch')
 cases.push({id:cases.length+1,s,r,o,alt,cross,back,q,source,eligible,normal})
}
base.forEach(x=>add(...x))
base.forEach(([s,r,o,x,y,q],i)=>{
 const [m,n]=swaps[i]
 add(m,n,o==='A'?'B':'A',x,y,q.map(t=>t.replace(s,m).replace(r,n).replace(/[AB]/g,k=>k==='B'?'A':'B')))
})
add('Y14','T68','A','unknown','missing',['Y14 在 A 路初测偏高','B 路已实测正常，工况未变','参考件 T68 本轮独立实测正常','Y14 在 B 路的复测记录缺失，是否执行未知','当班人确认 T68 本轮尚未在 A 路复测'])
add('X27','S59','B','done','missing',['X27 在 B 路初测异常','A 路换过夹具，测量时及当前资格未核实','参考件 S59 本轮独立实测正常','X27 在 A 路已复测，但测量时工况不明','S59 本轮明确未在 B 路复测'],false)
add('Z46','Q89','A','done','missing',['Z46 在 A 路初测异常','09:10 实测 B 路正常，此后工况未变','参考件 Q89 本轮独立实测正常','09:14 Z46 已在 B 路复测，工况未变','Q89 本轮明确未在 A 路复测'])
add('R72','J31','B','missing','done',['R72 在 B 路初测异常','A 路本轮实测正常，工况未变','参考件 J31 本轮是否正常尚未独立核实','R72 本轮明确未在 A 路复测','J31 已在 B 路复测'],true,false)
module.exports=cases
