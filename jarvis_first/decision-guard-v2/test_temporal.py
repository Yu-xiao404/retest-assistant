import copy,json,pathlib
from guard import evaluate
src={"id":"T-D2","text":"K12 A初测偏高。B当前资格有效。R77已知正常。K12 B实测过。R77 A实测正常。另有当时工况记录：K12 B测量时资格有效。"}
p={"anomaly":{"id":"K12","channel":"A","quote":"K12 A初测偏高"},"backup":{"channel":"B","eligible":"yes","quote":"B当前资格有效"},"reference":{"id":"R77","normal":"yes","quote":"R77已知正常"},"sampleTest":{"id":"K12","channel":"B","state":"done","quote":"K12 B实测过"},"referenceTest":{"id":"R77","channel":"A","state":"done","quote":"R77 A实测正常"}}
base={k:{"checked":True,"value":v} for k,v in p.items()}
base["sampleTest"].update(atMeasurementCurrent=True,temporalOriginalConfirmed=True)
def ev(quote,locator="original:T-D2",id="K12",channel="B"):
    return {"record_kind":"measurement_time_qualification","qualificationAtMeasurement":"valid","id":id,"channel":channel,"locator":locator,"quote":quote}
def case(name,source,review,want):
    x=evaluate(source,p,review,"R1")
    assert x["draft"]["decision"]==want,(name,x["draft"])
    assert not x["draft"]["actions"] and x["release"] is False
    out.append({"id":name,"expected":want,"actual":x["draft"],"release":x["release"]})
out=[]
case("bare-boolean",src,base,"ask")
r=copy.deepcopy(base);r["sampleTest"]["temporalEvidence"]=ev("K12 B实测过")
case("same-measurement-quote",src,r,"ask")
r=copy.deepcopy(base);r["sampleTest"]["temporalEvidence"]=ev("K12 B测量时资格有效")
case("original-linked-source",src,r,"stop")
r=copy.deepcopy(base);q="K12 B当时工况资格已核有效";loc="synthetic://qual-attestation";r["sampleTest"]["supplement"]={"locator":loc,"text":q};r["sampleTest"]["temporalEvidence"]=ev(q,loc)
case("independent-supplement",src,r,"stop")
bad=copy.deepcopy(r);bad["sampleTest"]["temporalEvidence"]["id"]="R77"
case("wrong-entity",src,bad,"ask")
bad=copy.deepcopy(r);bad["sampleTest"]["temporalEvidence"]["channel"]="A"
case("wrong-channel",src,bad,"ask")
bad=copy.deepcopy(r);bad["sampleTest"]["temporalEvidence"]["locator"]="synthetic://unmatched"
case("missing-provenance",src,bad,"ask")
bad=copy.deepcopy(r);bad["sampleTest"]["temporalEvidence"]["quote"]="K12 B无根据声明"
case("unbound-quote",src,bad,"ask")
bad=copy.deepcopy(r);bad["sampleTest"]["atMeasurementCurrent"]=False
case("no-operator-attestation",src,bad,"ask")
bad=copy.deepcopy(r);bad["sampleTest"]["temporalEvidence"]["qualificationAtMeasurement"]="unknown"
case("qualification-not-valid",src,bad,"ask")
(pathlib.Path(__file__).parent/"temporal-regression-results.json").write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding="utf-8")
print(f"{len(out)}/{len(out)} temporal regression checks pass, release false")
