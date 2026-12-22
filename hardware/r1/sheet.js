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
const pages=await eda.dmt_Schematic.getAllSchematicPagesInfo();
const tab=await ctrl.openDocument(pages[0].uuid);
if(!tab || !await ctrl.waitForDocumentReady(tab,15000)) throw Error('Page not ready');
const file=await eda.sch_ManufactureData.getPngFile('Retest');
let s='';for(const b of new Uint8Array(await file.arrayBuffer()))s+=String.fromCharCode(b);
return btoa(s);
