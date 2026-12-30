"""Build the complete Retest-AB-R1 sheet offline. No remote parts library required."""
import json
from pathlib import Path
from hashlib import sha256
from itertools import count

base=Path(__file__).parent/'Retest-AB-R1'
project=json.loads((base/'Retest-AB-R1.eprj3').read_text())
profile=project['profile']
sheet=next(iter(profile['sheets']))
sch=next(iter(profile['schematics']))
def uid(key):
    return sha256(('R1-'+key).encode()).hexdigest()[:16]
def js(v):
    return json.dumps(v,ensure_ascii=False,separators=(',',':'))
rows=[]
counter=count(1)
def add(kind,data,id=None):
    seq=next(counter)
    h=dict(type=kind,ticket=seq)
    if kind!='DOCHEAD': h['id']=id or uid(str(seq))
    rows.append(js(h)+'||'+js(data)+'|')
    return h.get('id')
def doc(kind,id,title,**kw):
    add('DOCHEAD',dict(docType=kind,client='a713295b21005aca',uuid=id,updateTime=1797914011422,version='1797914011422',editVersion='4.1.128',user={}))
    add('META',dict(title=title,source='',**kw),'META')
    if kind!='DEVICE':add('CANVAS',dict(originX=0,originY=0,yAxisDirection='up'),'CANVAS')
def basic():
    return dict(zIndex=1,locked=False,yAxisDirection='up',groupId='')
def font(x,y,value,size=12):
    return dict(x=x,y=y,rotation=0,value=value,color=None,fillColor=None,fontFamily=None,fontSize=size,underline=None,italic=None,fontWeight=None,align='CENTER_MIDDLE',strikeout=None,version='2.0')
def attr(parent,key,val,x=None,y=None,part=None):
    d=dict(**basic(),**font(x,y,val),parentId=parent,key=key,keyVisible=False,valueVisible=x is not None)
    if part:d['partId']=part
    add('ATTR',d)
def lineStyle():
    return dict(strokeColor=None,strokeStyle=None,strokeWidth=1,fillStyle=None,fillColor=None)
def text(x,y,value,size):
    add('TEXT',dict(**basic(),**font(x,y,value,size)))
def sym(kind):
    return uid(kind),uid(kind+'dev'),'pid'+uid(kind+'part')
def symbol(kind,value):
    s,d,part=sym(kind)
    doc('SYMBOL',s,kind,description=value,tags=[],docType=2)
    add('PART',dict(BBOX=[-40,-10,40,10],title=''),part)
    attr(part,'Symbol',s,part=part)
    attr(part,'Designator',kind+'?',part=part)
    for n,side in enumerate([-1,1] if kind!='TP' else [-1],1):
        pin=add('PIN',dict(**basic(),partId=part,display=True,x=side*40,y=0,length=20,rotation=0 if side==-1 else 180,color=None,pinShape='NONE'))
        for k,v in [('Pin Number',str(n)),('Pin Name',str(n)),('Pin Type','Passive')]:
            attr(pin,k,v,part=part)
    def box(a,b,h):
        add('RECT',dict(**basic(),**lineStyle(),partId=part,dotX1=a,dotY1=h,dotX2=b,dotY2=-h,radiusX=0,radiusY=0,rotation=0))
    if kind=='TP':box(-20,-8,6)
    elif kind=='R':box(-20,20,7)
    else:
        box(-20,-9,7)
        box(9,20,7)
    doc('DEVICE',d,kind,tags=[],images=[],attributes={'Symbol':s,'Designator':kind+'?','Value':value,'Name':value})
values={'R':'100R 1%','J':'SAMPLE','JP':'BYPASS','TP':'PROBE'}
for t,v in values.items():symbol(t,v)
doc('SCH_PAGE',sheet,'P1',schematic=sch,zIndex=1)
def comp(kind,ref,x,y,rot=0):
    s,d,part=sym(kind)
    attrs=dict(Devices='[]',Symbols='[]',Footprints='[]',FootprintName=None,DeviceName=js(dict(name=kind,uuid=d,source='')),SymbolName=js(dict(name=kind,uuid=s,source='')))
    p=add('COMPONENT',dict(**basic(),partId=part,x=x,y=y,rotation=rot,isMirror=False,attrs=attrs))
    for key,val in [('Symbol',s),('Device',d),('Unique ID',uid(ref)),('Add into BOM','yes'),('Convert to PCB','yes')]:
        attr(p,key,val)
    attr(p,'Designator',ref,x,y+23)
    attr(p,'Value',values[kind],x,y-24)
def wire(net,x,y,*points):
    p=add('WIRE',basic())
    attr(p,'NET',net)
    for u,v in points:
        add('LINE',dict(lineGroup=p,startX=x,startY=y,endX=u,endY=v,yAxisDirection='up',**lineStyle()))
        x,y=u,v
text(550,745,'RETEST   /   A + B      •      R1',23)
text(550,704,'PASSIVE RESISTANCE FIXTURE     /     NO EXTERNAL POWER',14)
for k,c,y in [('1','A',600),('2','B',330)]:
    comp('TP',c+'1',120,y,180)
    comp('R','R'+k,430,y)
    comp('JP','JP'+k,430,y-110)
    comp('J','J'+k,750,y)
    comp('TP',c+'2',990,y)
    wire(c+'_IN',160,y,(300,y),(390,y))
    wire(c+'_IN',300,y,(300,y-110),(390,y-110))
    wire(c+'_MID',470,y,(560,y),(710,y))
    wire(c+'_MID',470,y-110,(560,y-110),(560,y))
    wire(c+'_OUT',790,y,(950,y))
    for x,n in [(227,'IN'),(625,'MID'),(866,'OUT')]:
        text(x,y+17,c+'_'+n,11)
    text(790,y-110,'JP'+k+'  CLOSED = BASE     /     OPEN = +100R',13)
text(550,115,'J1 / J2     2.54 mm socket   •   Insert one isolated sample at a time',14)
text(550,75,'Disconnect meter before changing samples or jumpers. No shared return.',12)
if __name__=='__main__':
    import sys
    if len(sys.argv)!=2:raise SystemExit('Specify a new output file for P1.esch2')
    with open(sys.argv[1],'x') as out:out.write('\n'.join(rows)+'\n')
