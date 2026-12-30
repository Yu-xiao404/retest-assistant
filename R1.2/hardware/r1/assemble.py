"""Group the CLI's flat pads into embedded footprints without moving any copper."""
from schematic import uid, sym, js, values, rows, add, doc
import argparse
import json
from pathlib import Path
from collections import defaultdict

def parse(line):
    a,b=line.strip().removesuffix('|').split('||')
    return json.loads(a),json.loads(b)
def dump(h,d):
    return js(h)+'||'+js(d)+'|'
def save(path,content):
    path.write_text('\n'.join(content)+'\n')

names={'TP':'TP_145mil_PTH','J':'SOCKET_1X02_P2.54','JP':'HEADER_1X02_P2.54','R':'AXIAL_P10.16'}
def fp(t):return uid('foot-'+t)
def desc(t):return js(dict(name=names[t],uuid=fp(t),source=''))
def attrs(t):
    s,d,_=sym(t)
    return {'Footprint':fp(t),'Device':d,'Symbol':s,'Value':values[t],'Name':values[t]}
def identify(ref):
    return 'TP' if ref[0] in 'AB' else ref.rstrip('12')
parser=argparse.ArgumentParser(description='Build schematic and PCB documents in a new staging directory')
parser.add_argument('destination',type=Path)
base=parser.parse_args().destination
base.mkdir()
(base/'pcb').mkdir()
(base/'sch/Schematic1').mkdir(parents=True)
board=[]
groups=defaultdict(list)
for line in (Path(__file__).resolve().parent/'layout.raw').read_text().splitlines():
    h,d=parse(line)
    if h['type']=='PAD':
        ref,_,n=d['num'].partition('.')
        groups[ref].append((n or '1',d))
        continue
    if h['type']=='PREFERENCE':d.setdefault('preferenceConfig','')
    if h['type']=='PRIMITIVE':d.setdefault('display',True)
    board.append(dump(h,d))
assert len(groups)==10
defs=[]
instances=[]
seen=set()
for ref,pads in groups.items():
    t=identify(ref)
    x,y=[pads[0][1][k] for k in ('centerX','centerY')]
    if t not in seen:
        seen.add(t)
        first=len(rows)
        doc('FOOTPRINT',fp(t),names[t],tags=[],description=values[t],docType=4)
        add('CANVAS',next(parse(l)[1] for l in (Path(__file__).resolve().parent/"layout.raw").read_text().splitlines() if parse(l)[0]["type"]=="CANVAS"), 'CANVAS')
        for n,p in pads:
            add('PAD',dict(p,num=n,netName='',centerX=p['centerX']-x,centerY=p['centerY']-y),uid(t+n+'pad'))
        defs.extend(rows[first:])
        del rows[first:]
    start=len(rows)
    cid=uid('pcb-'+ref)
    meta=dict(DeviceName=js(dict(name=t,uuid=sym(t)[1],source='')),Devices='[]',Footprints='[]',FootprintName=desc(t))
    add('COMPONENT',dict(partitionId='',groupId=0,layerId=1,locked=False,zIndex=-1,x=x,y=y,angle=0,attrs=meta,footprintPrimitives=True,specialColor='',pinSwap=False,pinSwapInfo={},layerIdReplacements={}),cid)
    a=attrs(t)
    a.update({'Unique ID':uid(ref),'Designator':ref,'Add into BOM':'yes','Convert to PCB':'yes'})
    for k,v in a.items():
        add('ATTR',dict(groupID=0,partitionId='',locked=False,zIndex=-1,layerId=3,parentId=cid,x=x,y=y,key=k,value=v,keyVisible=False,valueVisible=False,fontFamily='default',fontSize=45,strokeWidth=6,bold=False,italic=False,origin='CENTER_MIDDLE',angle=0,reverse=False,expansion=0,mirror=False,specialColor=''),cid+uid(k)[:6])
    for n,p in pads:
        add('PAD_NET',dict(partitionId='',padNet=p['netName'],padLen=0,propagationDelay=0,attrsMap={}),js(['PAD_NET',cid,n,uid(t+n+'pad')]))
    instances.extend(rows[start:])
    del rows[start:]
schematic=[]
for line in rows[:]:
    h,d=parse(line)
    if h['type']=='META' and 'attributes' in d:
        d['attributes'].update(attrs(d['title']))
    if h['type']=='COMPONENT':
        kind=json.loads(d['attrs']['DeviceName'])['name']
        d['attrs']['FootprintName']=desc(kind)
        schematic.append(dump(h,d))
        from schematic import attr
        attr(h['id'],'Footprint',fp(kind))
        schematic.append(rows.pop())
        continue
    schematic.append(dump(h,d))
# EPRJ3 documents carry their own library dependencies. Keep both sets identical.
split=next(i for i,s in enumerate(schematic) if parse(s)[1].get('docType')=='SCH_PAGE')
libraries=defs+schematic[:split]
save(base/'sch/Schematic1/P1.esch2',libraries+schematic[split:])
save(base/'pcb/PCB1.epcb2',libraries+board+instances)
