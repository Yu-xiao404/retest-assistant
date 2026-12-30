"""Run with Python 3 in the distributed r1 directory. Does not call EDA."""
import json,zipfile,hashlib
from pathlib import Path
from collections import defaultdict
here=Path(__file__).resolve().parent
root=here/'Retest-AB-R1'
ev=here/'checks'
def load(f):return json.loads((ev/f).read_text())
def verify(ok,msg):
    if not ok:raise ValueError(msg)
nets={}
for i,c in enumerate('AB',1):
    nets.update({c+'_IN':[c+'1',f'R{i}.1',f'JP{i}.1'],c+'_MID':[f'R{i}.2',f'JP{i}.2',f'J{i}.1'],c+'_OUT':[f'J{i}.2',c+'2']})
expected={p:net for net,pins in nets.items() for p in pins}
def flatten(components):
    out={}
    for item in components.values():
        ref=item['props']['Designator']
        for num,pin in item['pinInfoMap'].items():
            key=ref if ref[0] in 'AB' else ref+'.'+num
            verify(key not in out,key)
            out[key]=pin['net']
    return out
sch,pcb=[load(f+'-net.json')['components'] for f in ['sch','pcb']]
verify(len(sch)==len(pcb)==10 and sch.keys()==pcb.keys(),'component IDs')
for k in sch:
    for key in ('Designator','Footprint','Device','Value'):
        verify(sch[k]['props'][key]==pcb[k]['props'][key],key)
verify(flatten(sch)==flatten(pcb)==expected,'net mismatch')
verify(load('sch-drc.json')==[],'schematic DRC')
drc=load('pcb-drc.json')
verify(drc['state']=='passed' and drc['totalCount']==drc['failedItems']==0,'PCB DRC')
points={id:(x,y) for id,x,y,n in load('placement.json')}
paths=defaultdict(list)
for l in (root/'pcb/PCB1.epcb2').read_text().splitlines():
    if not l:continue
    h,d=map(json.loads,l.removesuffix('|').split('||'))
    if h['type']=='LINE' and d.get('layerId')==1:
        paths[d['netName']].append(((d['startX'],d['startY']),(d['endX'],d['endY'])))
verify(paths.keys()==nets.keys(),'unexpected copper')
for name,pins in nets.items():
    reachable={points[pins[0]]}
    for _ in paths[name]:
        for a,b in paths[name]:
            if a in reachable or b in reachable:reachable.update([a,b])
    verify(all(points[p] in reachable for p in pins),name)
    verify(all(a in reachable and b in reachable for a,b in paths[name]),name+' stub')
for f in ('pcb','sch'):
    v=load(f+'-format.json')
    verify(v['ok'] and v['summary']['warning']==0,'document format')
    profile=json.loads((root/'Retest-AB-R1.eprj3').read_text())['profile']
    for notice in v['problems']:
        verify(notice['code']=='REF_UNVERIFIABLE' and notice['value'] in profile[notice['field']+'s'],'cross reference')
for name,digest in load('files.json').items():
    verify(hashlib.sha256((here/name).read_bytes()).hexdigest()==digest,name)
with zipfile.ZipFile(here/'Gerber-R1.zip') as z:
    verify(z.testzip() is None,'Gerber CRC')
print('10 components, 16 pins, 6 networks, 2 isolated paths. DRC reports and file checks passed.')
