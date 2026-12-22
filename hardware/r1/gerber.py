"""Review this specific 4.1.128 export (metric 4:5, circular apertures and straight tracks)."""
from pathlib import Path
import re,zipfile,json
base=Path(__file__).resolve().parent
z=zipfile.ZipFile(base/'Gerber-R1.zip')
def content(ext):
    (name,)=[n for n in z.namelist() if n.endswith('.'+ext)]
    return z.read(name).decode()
def layer(ext):
    data=content(ext)
    assert '%FSLAX45Y45*%' in data and '%MOMM*%' in data
    sizes={k:float(v) for k,v in re.findall(r'%ADD(\d+)C,([.\d]+)',data)}
    pads={};segments=[]
    for l in data.splitlines():
        if l.startswith('G54D'):d=sizes[l[4:-1]]
        elif l.startswith('G01'):
            x,y,op=re.fullmatch(r'G01X(-?\d+)Y(-?\d+)D0([123])\*',l).groups()
            end=int(x)/100000,int(y)/100000
            if op=='3':
                assert end not in pads
                pads[end]=d
            if op=='1':segments.append((start,end,d))
            start=end
        else:assert not l.startswith(('G02','G03','X','Y','G36'))
    return pads,segments
def mm(x,y):return round(x*.0254,5),round(y*.0254,5)
expected={mm(x,y):p for p,x,y,_ in json.loads((base/'checks/placement.json').read_text())}
top,tracks=layer('GTL')
assert len(expected)==16 and top.keys()==expected.keys() and layer('GBL')==(top,[])
for ext in ('GTS','GBS'):
    mask,_=layer(ext)
    assert mask.keys()==top.keys() and all(mask[k]>=d for k,d in top.items())
drill=content('DRL')
assert ';TYPE=PLATED' in drill and 'METRIC' in drill
tools={k:float(v) for k,v in re.findall(r'T(\d+)C([.\d]+)',drill)}
holes={}
for l in drill.splitlines():
    if re.fullmatch(r'T\d+',l):size=tools[l[1:]]
    if l.startswith('X'):
        pt=tuple(map(float,l[1:].split('Y')))
        assert pt not in holes
        holes[pt]=size
assert holes.keys()==top.keys()
for pt,p in expected.items():
    assert holes[pt]==(.9144 if p.startswith('R') else 1.1 if p.startswith('JP') else 1.016)
    assert top[pt]==(3.683 if p[0] in 'AB' else 1.905)
outline=layer('GKO')[1]
assert [a for a,b,w in outline]==[(0,0),(0,40.64),(66.04,40.64),(66.04,0)]
assert all(outline[i][1]==outline[(i+1)%4][0] for i in range(4))
actual=[]
for l in (base/'Retest-AB-R1/pcb/PCB1.epcb2').read_text().splitlines():
    h,d=map(json.loads,l.removesuffix('|').split('||'))
    if h['type']=='LINE' and d['layerId']==1:
        actual.append((mm(d['startX'],d['startY']),mm(d['endX'],d['endY']),round(d['width']*.0254,5)))
assert len(actual)==14 and sorted(actual)==sorted(tracks)
def view():
    out=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 66.04 40.64"><g transform="translate(0 40.64) scale(1 -1)">',
         '<rect width="66.04" height="40.64" fill="#074641"/>']
    for layerdata,color in [(tracks,'#26887a'),(layer('GTO')[1],'#f5fff9')]:
        for ((x,y),(u,v),d) in layerdata:
            out.append(f'<path d="M{x} {y}L{u} {v}" stroke="{color}" stroke-width="{d}" stroke-linecap="round"/>')
    for group,color in [(top,'#f5c566'),(holes,'#102b30')]:
        for (x,y),d in group.items():
            out.append(f'<circle cx="{x}" cy="{y}" r="{d/2}" fill="{color}"/>')
    return ''.join(out)+'</g></svg>'
if __name__=='__main__':
    (base/'board.svg').write_text(view())
    print('66.04 x 40.64 mm | plated holes 16 | copper and mask centers aligned | 14 tracks match source')
