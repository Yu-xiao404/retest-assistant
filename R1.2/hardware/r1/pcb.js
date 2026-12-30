// Invoke in a dedicated Retest-AB-R1 session. Positions and sizes are mil.
const opts=__CLI__.args || {};
let pr;
for(let n=0;n<30;n++){
  pr=await eda.dmt_Project.getCurrentProjectInfo();
  if(pr?.name) break;
  await new Promise(r=>eda.sys_Timer.setTimeoutTimer('wait-'+Math.random(),500,r));
}
if(pr?.name.split('/').pop()!=='Retest-AB-R1') throw Error('Wrong project');
await eda.dmt_Project.waitForReady(pr.uuid,18000);
const ctrl=eda.dmt_EditorControl;
const pcbs=await eda.dmt_Pcb.getAllPcbsInfo();
if(pcbs?.length!==1) throw Error('Expected one PCB');
if(!await eda.dmt_Project.waitForReady()) throw Error("project not ready");
const tab=await ctrl.openDocument(pcbs[0].uuid);
if(!tab || !await ctrl.waitForDocumentReady(tab,18000)) throw Error('PCB not ready');
const pad=eda.pcb_PrimitivePad,line=eda.pcb_PrimitiveLine;
const silk=eda.pcb_PrimitiveString,poly=eda.pcb_PrimitivePolyline;
let step=0;const check=async p=>{step++;try{if(!await p) throw Error('Create failed')}catch(e){throw Error('step '+step+' '+e.message)}};
const txt=(x,y,s,h=50)=>check(silk.create(3,x,y,s,'default',h,7,5,0,false,0,false,false));
const stroke=(x,y,u,v)=>check(poly.create('',3,eda.pcb_MathPolygon.createPolygon([x,y,'L',u,v]),8,false));
const route=(net,x,y,u,v)=>check(line.create(net,1,x,y,u,v,20,false));
const coords=[];
for(const [k,c,y] of [[1,'A',1140],[2,'B',500]]){
  const put=(id,x,dy,net,d=75,h=40)=>coords.push([id,x,y+dy,c+'_'+net,d,h]);
  put(c+'1',300,0,'IN',145,40);
  put('R'+k+'.1',800,0,'IN',75,36);
  put('R'+k+'.2',1200,0,'MID',75,36);
  put('JP'+k+'.1',950,-200,'IN',75,43.307087);
  put('JP'+k+'.2',1050,-200,'MID',75,43.307087);
  put('J'+k+'.1',1650,0,'MID');
  put('J'+k+'.2',1750,0,'OUT');
  put(c+'2',2300,0,'OUT',145,40);
}
if(opts.write===true){
  for(const api of [pad,silk,line,poly,eda.pcb_PrimitiveComponent]){
    if((await api.getAll()).length)throw Error('Refuse to overwrite existing layout');
  }
  const border=eda.pcb_MathPolygon.createPolygon([0,0,'L',2600,0,2600,1600,0,1600,0,0]);
  await check(poly.create('',11,border,10,false));
  for(const [id,x,y,net,d,h] of coords)
    await check(pad.create(12,id,x,y,0,['ELLIPSE',d,d],net,['ROUND',h],0,0,0,true,0));
  await txt(660,1470,'RETEST   /   AB     R1',66);
  await txt(1980,1470,'OHMS ONLY    NO POWER',54);
  await stroke(105,1365,2495,1365);
  await stroke(105,750,2495,750);
  for(const [k,c,y] of [[1,'A',1140],[2,'B',500]]){
    await route(c+'_IN',300,y,800,y);
    await route(c+'_IN',800,y,800,y-50);
    await route(c+'_IN',800,y-50,950,y-200);
    await route(c+'_MID',1200,y,1200,y-50);
    await route(c+'_MID',1200,y-50,1050,y-200);
    await route(c+'_MID',1200,y,1650,y);
    await route(c+'_OUT',1750,y,2300,y);
    await txt(300,y+148,c+'1',68);await txt(2300,y+148,c+'2',68);
    await txt(1000,y+143,'R'+k+'   100R');
    await txt(1700,y+143,'J'+k+'   SAMPLE');
    await txt(720,y-200,'JP'+k);
    await txt(1590,y-200,'SHORT = BASE',43);
    for(const [x,w,h] of [[1000,142,70],[1700,124,78]]){
      await stroke(x-w,y+h,x+w,y+h);await stroke(x-w,y-h,x+w,y-h);
      await stroke(x-w,y+h,x-w,y-h);await stroke(x+w,y+h,x+w,y-h);
    }
  }
  if(!await eda.pcb_Document.save())throw Error('Save failed');
}
const actual=(await pad.getAll()).map(p=>[p.getState_PadNumber(),p.getState_X(),p.getState_Y(),p.getState_Net()]).sort();
if(JSON.stringify(actual)!==JSON.stringify(coords.map(r=>r.slice(0,4)).sort()))throw Error(JSON.stringify(actual));
const result={actual,tracks:(await line.getAll(undefined,1)).length,labels:(await silk.getAll(3)).length};
if(opts.drc) result.drc=await eda.pcb_Drc.checkDetailed();
if(opts.gerber){
  const file=await eda.pcb_ManufactureData.getGerberFile('Retest-AB-R1');
  if(!file?.size)throw Error('Gerber empty');
  const bytes=new Uint8Array(await file.arrayBuffer());
  let s=''; for(const b of bytes) s+=String.fromCharCode(b);
  result.zip=btoa(s);
}
return result;
