
import json,sys,pathlib,zipfile
root=pathlib.Path(__file__).resolve().parent
ref=root.parent.parent/'candidate1'/'board-reference'
sys.path.insert(0,str(ref))
import board_reference
archive=ref/'retest-v0.6.zip'
bad=root/'missing-B2.zip'
if sys.argv[1]=='prepare':
 with zipfile.ZipFile(archive) as i, zipfile.ZipFile(bad,'w',zipfile.ZIP_DEFLATED) as o:
  for e in i.infolist():
   data=i.read(e.filename)
   if e.filename==board_reference.ROOT+'checks/placement.json':
    rows=json.loads(data)
    filtered=[x for x in rows if x[0]!='B2']
    assert len(rows)-len(filtered)==1
    data=json.dumps(filtered).encode('utf-8')
   o.writestr(e,data)
 print('Removed B2 placement in separate synthetic archive; original unchanged')
else:
 request=json.load(sys.stdin)
 selected={'healthy':archive,'missing-B2':bad}.get(request['fixture'])
 if selected is None:
  print(json.dumps(board_reference.blank('unknown-fixture')))
 else:
  print(json.dumps(board_reference.lookup(selected,request['card']),ensure_ascii=True))

