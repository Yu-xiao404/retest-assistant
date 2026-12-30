'use strict';
const BLOCK=require('./blocked-review.cjs');
function selectServer(filename,noteFilename){
 const file=BLOCK.readPending(filename),p=file.pending;
 if(p.status==='pending-review'){
  require('../jarvis_first/workbench/host.cjs').validatePending(p);
  return {kind:'pending-review',server:require('./host-review.cjs').createServer(file.file,{simulationOnly:process.env.RETEST_HOST_BROWSER_SIMULATION==='1'})};
 }
 BLOCK.ensureBlocked(p);
 return {kind:'clarification-only',server:BLOCK.createServer(file.file,noteFilename)};
}
function command(args){
 if(args.length<1||args.length>3)throw Error('node mobile/open-result.cjs pending.json [operator-note.txt] [port]');
 const portOnly=args.length===2&&/^\d+$/.test(args[1]),note=portOnly?undefined:args[1],port=BLOCK.portArg(portOnly?args[1]:args[2],3013);
 const {kind,server}=selectServer(args[0],note);
 server.listen(port,'127.0.0.1',()=>console.log(kind+': http://127.0.0.1:'+port+'/'));
}
if(require.main===module){try{command(process.argv.slice(2));}catch(e){console.error('Blocked: '+e.message);process.exitCode=2;}}
module.exports={selectServer,command};
