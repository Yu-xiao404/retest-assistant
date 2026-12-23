const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict'),AI=require('./ai-review.cjs');
const r=JSON.parse(fs.readFileSync(p.join(__dirname,'../live-kit/clean-offline-evidence.json'),'utf8'));
assert.equal(r.mode,'offline-replay-of-real-public-run');assert.equal(r.release,false);
const x=AI.inspect(r.import);assert.equal(x.release,false);assert.equal(x.reviewRequired,true);assert.equal(x.signature,null);assert.equal(x.metadata.providerIdentityVerified,false);assert.equal(x.matrix.rows.length,2);assert.equal(x.replayReceipt.replay,true);
console.log('offline evidence imports into workbench, 2 rows, release=false');
