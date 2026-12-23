import json,subprocess,pathlib
from guard import evaluate
here=pathlib.Path(__file__).resolve().parent
workbench=here.parent/"workbench"
defs=json.loads((here/"crosscheck-prestates.json").read_text(encoding="utf-8"))
payloads=[];ds=[]
for n,d in enumerate(defs):
    origin="A" if n%2==0 else "B";alt="B" if origin=="A" else "A";s="U42";r=s if d.get("same") else "V89"
    qual=d.get("qual","yes");q1=f"{s} {origin}初测偏高";q2=f"{alt}路当前资格{qual}";q3=f"{r}确认正常参考件"
    qs=f"{s} {alt}路"+{"done":"实测过","missing":"候选未做标记","unknown":"记录不明确"}[d["s"]]
    qr=f"{r} {origin}路"+{"done":"实测过","missing":"候选未做标记","unknown":"记录不明确"}[d["r"]]
    item={"id":d["id"],"text":"；".join((q1,q2,q3,qs,qr))}
    p={"id":d["id"],"anomaly":{"id":s,"channel":origin,"quote":q1},"backup":{"channel":alt,"eligible":qual,"quote":q2},"reference":{"id":r,"normal":"yes","quote":q3},"sampleTest":{"id":s,"channel":alt,"state":d["s"],"quote":qs},"referenceTest":{"id":r,"channel":origin,"state":d["r"],"quote":qr},"ambiguity":[]}
    reviews={k:{"checked":True,"value":p[k]} for k in ("anomaly","backup","reference","sampleTest","referenceTest")}
    for k,letter in (("sampleTest","sc"),("referenceTest","rc")):
        if d.get(letter):reviews[k]["missingConfirmation"]=d[letter]
    if d.get("uncheckedRef"):reviews["referenceTest"]["checked"]=False
    if d.get("temporal"):
        reviews["sampleTest"]["atMeasurementCurrent"]=True
        if d["temporal"]=="original":reviews["sampleTest"]["temporalOriginalConfirmed"]=True
        else:
            quote=f"{s} {alt}路实测时的资格已核对有效"
            reviews["sampleTest"]["supplement"]={"locator":"synthetic://time-qualification","text":quote}
            # Explicit synthetic reviewer classification of the separate temporal source,
            # not a model inference or an automatic conversion in production.
            reviews["sampleTest"]["temporalEvidence"]={"record_kind":"measurement_time_qualification","qualificationAtMeasurement":"valid","id":s,"channel":alt,"locator":"synthetic://time-qualification","quote":quote}
    revision=d.get("revision","R1")
    payloads.append({"import":{"item":item,"receipt":{"status":"completed","business_output":json.dumps(p,ensure_ascii=False)}},"reviews":reviews,"fixture":"healthy","board_revision":revision})
    ds.append(evaluate(item,p,reviews,revision))
node=r"""
const fs=require('fs');const AI=require(process.argv[1]+'/ai-review.cjs');const run=require(process.argv[1]+'/server.cjs').run;const data=JSON.parse(fs.readFileSync(0,'utf8'));let out=[];
for(const x of data)try{out.push(AI.evaluate(x,run));}catch(e){out.push({error:String(e.message),release:false,reviewRequired:true,board:{reference:null},draft:{decision:'rejected',actions:[],questions:[]}});}
console.log(JSON.stringify(out));
"""
proc=subprocess.run(["node","-e",node,str(workbench)],input=json.dumps(payloads,ensure_ascii=False).encode(),stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True)
ws=json.loads(proc.stdout)
def norm(x):
    draft=x["draft"]
    actions=sorted(({"abnormal":"sample"}.get(a["role"],a["role"]),a["id"],a["channel"]) for a in draft["actions"])
    act={"suggest":"dispatch"}.get(draft["decision"],draft["decision"])
    return {"action":act,"actions":actions,"questions":draft["questions"],"lookup":x["board"].get("can_lookup_static_reference",bool(x["board"].get("reference"))),"release":x["release"]}
results=[]
for d,p,dr,wr in zip(defs,payloads,ds,ws):
    dv=norm(dr);wv=norm(wr)
    results.append({"id":d["id"],"prestate":d,"D":dv,"workbench":wv,"direction_equal":dv["action"]==wv["action"] and dv["actions"]==wv["actions"],"lookup_equal":dv["lookup"]==wv["lookup"],"error":wr.get("error")})
(here/"crosscheck-results.json").write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding="utf-8")
for r in results:
 print(r["id"],r["D"]["action"],r["workbench"]["action"],r["direction_equal"],r["D"]["lookup"],r["workbench"]["lookup"],len(r["D"]["questions"]),len(r["workbench"]["questions"]))
