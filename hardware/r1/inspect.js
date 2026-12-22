let project;
for (let i=0; i<40; i++) {
  project=await eda.dmt_Project.getCurrentProjectInfo();
  if (project?.uuid) break;
  await new Promise(r=>eda.sys_Timer.setTimeoutTimer("wait-"+Math.random(),500,r));
}
if (project?.name?.split('/').pop() !== 'Retest-AB-R1') throw Error('Wrong project or still loading');
await eda.dmt_Project.waitForReady(project.uuid,15000);
const ctrl=eda.dmt_EditorControl;
await eda.dmt_Project.waitForReady();
const pcbs=await eda.dmt_Pcb.getAllPcbsInfo();
const tab=await ctrl.openDocument(pcbs[0].uuid);
if(!tab || !await ctrl.waitForDocumentReady(tab,18000))throw Error('PCB not ready');
if(__CLI__.args?.sync){if(!await eda.pcb_Document.importChanges(undefined,true))throw Error("Import changes failed");if(!await eda.pcb_Document.save())throw Error("Save failed");}
const parts=[];
for(const p of await eda.pcb_PrimitiveComponent.getAll()){
  const pins=await p.getAllPins();
  parts.push([p.getState_Designator(),pins?.map(q=>[q.getState_X(),q.getState_Y(),q.getState_Net()])]);
}
const drc=await eda.pcb_Drc.checkDetailed();
const result={parts,drc,netlist:await eda.pcb_Net.getNetlist()};
if(__CLI__.args?.gerber && drc.state==='passed' && parts.length===10){
  const file=await eda.pcb_ManufactureData.getGerberFile('Retest-AB-R1');
  if(!file?.size) throw Error('No output');
  let s='';for(const b of new Uint8Array(await file.arrayBuffer()))s+=String.fromCharCode(b);
  result.zip=btoa(s);
}
return result;
