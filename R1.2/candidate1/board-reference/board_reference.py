"""Read-only offline R1 reference. No control, wiring instruction, or release."""
import hashlib, json, pathlib, re, sys, zipfile
ROOT = "retest/hardware/r1/"
ARCHIVE_SHA = "f9fe41020bd306d11ca0ab5ef0f27112483afc0262e4e8ae4bb4521cb7b84464"
PROJECT = "Retest-AB-R1/Retest-AB-R1.eprj3"
FILES = ("checks/files.json", "checks/pcb-net.json", "checks/sch-net.json", "checks/placement.json", PROJECT)
def sha(b):
    return hashlib.sha256(b).hexdigest()
def blank(reason):
    return {"release":False,"reference":None,"reason":reason}
def require(predicate, reason):
    if not predicate:
        raise ValueError(reason)
def topology(doc):
    result={}
    for v in doc["components"].values():
        p=v["props"]; ref=p["Designator"]
        require(ref not in result, "duplicate-component")
        result[ref]=(p["Value"], {str(k):x["net"] for k,x in v["pinInfoMap"].items()})
    return result
def unique(items,reason):
    require(len(items)==1,reason)
    return items[0]
def derive(data,channel):
    project=json.loads(data[PROJECT])
    require(project["name"]=="Retest-AB-R1","wrong-project")
    pcb=json.loads(data["checks/pcb-net.json"]); sch=json.loads(data["checks/sch-net.json"])
    require(pcb["projectId"]==sch["projectId"],"project-id-mismatch")
    a=topology(pcb); b=topology(sch)
    require(a==b,"sch-pcb-mismatch")
    placed={}
    for row in json.loads(data["checks/placement.json"]):
        ref,x,y,net,*tail=row
        require(ref not in placed,"duplicate-placement")
        placed[ref]=net
    # Require all probe and sample roles mechanically. Do not hardcode component names.
    prefix=channel+"_"; probes=[]
    for net in (prefix+"IN",prefix+"OUT"):
        p=unique([f"{name}.{pin}" for name,(kind,pins) in a.items() if kind=="PROBE" for pin,n in pins.items() if n==net],"probe-not-unique")
        require(placed.get(p.rsplit(".",1)[0])==net,"probe-missing-or-placement-mismatch")
        probes.append(p.rsplit(".",1)[0])
    j=unique([(name,pins) for name,(kind,pins) in a.items() if kind=="SAMPLE" and set(pins.values())=={prefix+"MID",prefix+"OUT"}],"sample-not-unique")
    pins=[unique([pin for pin,n in j[1].items() if n==net],"sample-pin-not-unique") for net in (prefix+"MID",prefix+"OUT")]
    return [f"{j[0]}.{pin}" for pin in pins],probes
def lookup(archive,card):
    if card.get("release") is not False or card.get("reviewRequired") is not True: return blank("not-unreleased-review-card")
    if card.get("board_revision")!="R1": return blank("wrong-or-unspecified-revision")
    if card.get("action")!="dispatch" or card.get("issues")!=[]: return blank("not-single-unambiguous-supplement")
    actions=card.get("actions")
    if not isinstance(actions,list) or len(actions)!=1: return blank("not-single-unambiguous-supplement")
    a=actions[0]
    if not isinstance(a,dict) or a.get("role") not in ("sample","reference") or a.get("channel") not in ("A","B") or not isinstance(a.get("id"),str) or not re.fullmatch(r"[A-Za-z0-9_-]+",a["id"]): return blank("invalid-target")
    try:
        arc=pathlib.Path(archive)
        require(sha(arc.read_bytes())==ARCHIVE_SHA,"source-archive-hash-mismatch")
        with zipfile.ZipFile(arc) as z:
            require(len(z.namelist())==len(set(z.namelist())),"duplicate-archive-entry")
            data={name:z.read(ROOT+name) for name in FILES}
            manifest=json.loads(data["checks/files.json"])
            require(PROJECT in manifest,"project-not-in-manifest")
            for name,expected in manifest.items():
                require(sha(z.read(ROOT+name))==expected,"manifest-component-hash-mismatch")
        pins,points=derive(data,a["channel"])
        # No measurement instructions, only names to cross-check on the drawing.
        return {"release":False,"reference":{"label":"若人工最终确认，供查图的静态参考","board_revision":"R1","channel":a["channel"],"sample_connector_pins":pins,"probe_names":points,
            "sources":[{"file":ROOT+name,"sha256":sha(data[name])} for name in FILES],"archive_sha256":ARCHIVE_SHA,"source_original_archive_sha256":"ae1e1e8151f36c18c7466026355e04789de29101e2443eb7fbf00d43020332d0"}}
    except (OSError,KeyError,ValueError,TypeError,zipfile.BadZipFile) as e:
        return blank("source-unavailable-or-inconsistent:"+str(e))
if __name__=="__main__":
    if len(sys.argv)!=3:
        raise SystemExit("Usage: python board_reference.py retest-v0.6.zip card.json")
    with open(sys.argv[2],encoding="utf-8-sig") as f:
        card=json.load(f)
    print(json.dumps(lookup(sys.argv[1],card),ensure_ascii=True,indent=2))