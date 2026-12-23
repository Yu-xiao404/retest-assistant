
const assert=require('node:assert/strict'),fs=require('node:fs'),p=require('node:path');
const root=__dirname,u='http://127.0.0.1:18743';
const base={header:{sample:'SYN-31',ref:'SYN-R78',origin:'A',referenceNormal:true,identityConfirmed:true},form:{qualification:'valid',sample:'pending',reference:'done',source:'synthetic://local-workbench'},fixture:'healthy',board_revision:'R1'};
const cases=[
 ['B-cross',{},'suggest',['J2.1','J2.2'],['B1','B2']],
 ['A-ref',{header:{origin:'A'},form:{sample:'done_valid_current',reference:'pending'}},'suggest',['J1.1','J1.2'],['A1','A2']],
 ['complete',{form:{sample:'done_valid_current'}},'stop',null,null],
 ['qualification-changed',{form:{qualification:'unknown',sample:'done_previous'}},'ask',null,null],
 ['identity-unconfirmed',{header:{identityConfirmed:false}},'ask',null,null],
 ['missing-B2',{fixture:'missing-B2'},'suggest',null,null],
 ['wrong-version',{board_revision:'R2'},'suggest',null,null],
 ['late-qualification',{form:{sample:'done_unverified'}},'ask',null,null],
 ['both-missing',{form:{reference:'pending'}},'suggest',null,null]
];
function merge(delta){return {...base,...delta,header:{...base.header,...delta.header},form:{...base.form,...delta.form}}}
async function post(path,x){let r=await fetch(u+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(x)});assert.equal(r.status,200);return [await r.json(),r];}
const {server}=require('./server.cjs'); (async()=>{await new Promise(resolve=>server.listen(18743,'127.0.0.1',resolve));const results=[];let page=await fetch(u);assert.equal(page.status,200);assert((await page.text()).includes('R1 |'));
for(const [id,delta,decision,pins,probes] of cases){let [d]=await post('/api/card',merge(delta));assert.equal(d.draft.decision,decision,id);assert.equal(d.release,false);assert.equal(d.signature,null);assert.equal(d.reviewRequired,true);assert.deepEqual(d.board.reference?.sample_connector_pins||null,pins,id);assert.deepEqual(d.board.reference?.probe_names||null,probes,id);results.push({id,pass:true,result:d});}
const [e,r]=await post('/api/export',base);let saved=JSON.parse(fs.readFileSync(p.join(root,'receipts',e.receiptName),'utf8'));assert.deepEqual(e,saved);assert.equal(e.signature,null);assert.equal(e.release,false);assert(r.headers.get('content-disposition').includes(e.receiptName));
// Two state calls, latest loses point: client refresh uses AbortController and monotonic token; browser UI not verified here.
const [a,b]=await Promise.all([post('/api/card',base),post('/api/card',merge({form:{qualification:'unknown'}}))]);assert(a[0].board.reference);assert.equal(b[0].board.reference,null);
fs.writeFileSync(p.join(root,'http-test-results.json'),JSON.stringify({scope:'real localhost HTTP, synthetic only; no browser rendering asserted',results,export:{pass:true,filename:e.receiptName},parallelStateCheck:{pass:true}},null,2));
console.log(results.length+'/'+cases.length+' cases, export persistence, and concurrent state check passed');})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());


