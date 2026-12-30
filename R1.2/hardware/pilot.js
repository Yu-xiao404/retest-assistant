// lceda-pro invoke --session <id> --code-file pilot.js
// Only populate an empty pilot. Default is read-only. Coordinates in mil.
const layout = [['A1',400,800],['A2',800,800],['B1',400,400],['B2',800,400]];
const project = eda.dmt_Project;
const ctrl = eda.dmt_EditorControl;
const pads = eda.pcb_PrimitivePad;
const labels = eda.pcb_PrimitiveString;
let info;
for (let i = 0; i < 30; i++) {
  info = await project.getCurrentProjectInfo();
  if (info?.name) break;
  await new Promise(done => eda.sys_Timer.setTimeoutTimer("pilot-"+Math.random(),500,done));
}
if (info?.name?.split('/').pop() !== 'Retest-TP-Pilot') throw Error('Wrong project or still loading');
if (!await project.waitForReady(info.uuid, 12000)) throw Error('Project not ready');
const boards = await eda.dmt_Pcb.getAllPcbsInfo();
if (boards?.length !== 1 || boards[0].name !== 'PCB1') throw Error('Expected only PCB1');
const tab = await ctrl.openDocument(boards[0].uuid);
if (!tab || !await ctrl.waitForDocumentReady(tab,12000)) throw Error('PCB not ready');
const before = (await pads.getAll()).length;
if (!before && __CLI__.args?.write === true) {
  if ((await labels.getAll()).length) throw Error('Unexpected labels');
  for (const [id,x,y] of layout) {
    const pad = await pads.create(1,id,x,y,0,['ELLIPSE',100,100],'',null,0,0,0,false,0);
    if (!pad) throw Error('Cannot create '+id);
    const label = await labels.create(3,x,y+100,id,'default',45,6,3,0,false,0,false,false);
    if (!label) throw Error('Cannot label '+id);
  }
  if (!await eda.pcb_Document.save()) throw Error('Save failed');
}
const actual = (await pads.getAll()).map(p=>[p.getState_PadNumber(),p.getState_X(),p.getState_Y(),p.getState_Layer()]).sort();
const silk = (await labels.getAll(3)).map(p=>p.getState_Text()).sort();
if (JSON.stringify(actual)!==JSON.stringify(layout.map(row=>[...row,1])) ||
    silk.join(',')!=='A1,A2,B1,B2') throw Error(JSON.stringify({actual,silk}));
return {before,actual,silk};
