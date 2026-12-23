"""Portable public-only Jarvis replay/live evidence. No user-text upload."""
import argparse, contextlib, hashlib, io, json, os, pathlib, re, runpy, subprocess, sys, urllib.request
from matrix_decision import decide, parse_json
BASE=pathlib.Path(__file__).resolve().parent
PIN={
"public-item.json":"6c211608f6d28320f083e57caa8c94ba7c1eefa5f07c8abb10ac41e5e03df3ae",
"public-prompt.txt":"77013dbb3af67a7abfdf0694c356fb8f5a3ad686ea3578895c6bd17cd9816649",
"public-receipt.json":"6273a65bb718ba92f561421269f9316934807e14e2d74860f8fd96542a758c34",
"public-review.json":"818756f6bd333accd3e9bbb751cb78b4932283e49c7f779653cda3ceb45596bf"}
def sha(data):return hashlib.sha256(data).hexdigest()
def pinned(name):
    b=(BASE/name).read_bytes()
    if sha(b)!=PIN[name]:raise ValueError("public fixture integrity mismatch")
    return b
def fixture():
    item=json.loads(pinned("public-item.json"));prompt=pinned("public-prompt.txt")
    receipt=json.loads(pinned("public-receipt.json"));review=json.loads(pinned("public-review.json"))
    assert item["id"]=="PUBLIC-R1-F18" and receipt["input_sha256"]==sha(prompt)
    return item,prompt,receipt,review
def model(x):return x if isinstance(x,str) and re.fullmatch(r"[A-Za-z0-9._:-]{1,80}",x) else None
def public_business(x,item):
    try:
        p=parse_json(x)
        if not isinstance(p,dict) or set(p)!={"id","initial","backup","reference","cross","reference_original"} or p["id"]!=item["id"]:return None
        for k in ("initial","backup","reference","cross","reference_original"):
            v=p[k]
            expected={"initial":{"id","channel","quote"},"backup":{"channel","state","quote"},"reference":{"id","state","quote"},"cross":{"id","channel","state","quote"},"reference_original":{"id","channel","state","quote"}}[k]
            if not isinstance(v,dict) or set(v)!=expected:return None
            if "id" in v and v["id"] not in ("F18","G24",None):return None
            if "channel" in v and v["channel"] not in ("A","B"):return None
            if "state" in v and v["state"] not in ("yes","no","unknown","conflict","done","missing"):return None
            if v["quote"] is not None and (not isinstance(v["quote"],str) or v["quote"] not in item["text"]):return None
        return x
    except (TypeError,ValueError,KeyError):return None
def extract_models(raw):
    try:
        if isinstance(raw,bytes):raw=raw.decode("utf-8")
        if raw.startswith("data:"):raw=raw[5:].strip()
        obj=json.loads(raw)
        if not isinstance(obj,dict):return set()
        return {v for v in (model(obj.get("model")),model(obj["response"].get("model")) if isinstance(obj.get("response"),dict) else None) if v}
    except (TypeError,ValueError,UnicodeError):return set()
def worker(path):
    # Only the hash-pinned public prompt ever enters CLI stdin.
    item,prompt,_,_=fixture()
    original=urllib.request.OpenerDirector.open; network={};returned=set();calls=0
    class Response:
        def __init__(self,r):self.r=r
        def __getattr__(self,k):return getattr(self.r,k)
        def __enter__(self):self.r.__enter__();return self
        def __exit__(self,*a):return self.r.__exit__(*a)
        def __iter__(self):
            for line in self.r:
                returned.update(extract_models(line));yield line
        def read(self,*a):
            b=self.r.read(*a);returned.update(extract_models(b));return b
    def capture(opener,req,*a,**k):
        nonlocal calls
        calls+=1
        if calls!=1:raise RuntimeError("automatic second network attempt blocked")
        try:
            data=getattr(req,"data",None)
            if data:
                body=json.loads(data)
                if isinstance(body,dict):network["actual_request_model"]=model(body.get("model"))
        except (ValueError,TypeError,UnicodeError):pass
        try:
            r=original(opener,req,*a,**k);network["http_status"]=r.getcode();return Response(r)
        except Exception as e:
            code=getattr(e,"code",None)
            if isinstance(code,int):network["http_status"]=code
            raise
    oldin,oldargs=sys.stdin,sys.argv;stdout=io.StringIO();stderr=io.StringIO();err=False
    sys.stdin=io.TextIOWrapper(io.BytesIO(prompt),encoding="utf-8")
    sys.argv=[str(path),"--public-stdin"];urllib.request.OpenerDirector.open=capture
    try:
        with contextlib.redirect_stdout(stdout),contextlib.redirect_stderr(stderr):
            runpy.run_path(str(path),run_name="__main__")
    except SystemExit as e:err=e.code not in (None,0)
    except Exception:err=True
    finally:
        sys.stdin,sys.argv=oldin,oldargs;urllib.request.OpenerDirector.open=original
    try:
        obj=json.loads(stdout.getvalue())
        if not isinstance(obj,dict):obj={}
    except (TypeError,ValueError):obj={}
    business=public_business(obj.get("text"),item) if not err else None
    result={"status":"completed" if business else "live_reply_unavailable_or_rejected","business_output":business,"requested_model_echo":model(obj.get("requested_model")),"network":network,"returned_model_identifiers":sorted(returned),"network_attempts_observed":calls,"input_sha256":sha(prompt)}
    # Never print or save stdout/stderr, URLs, unknown fields, or raw reasoning.
    print(json.dumps(result,ensure_ascii=True))
def main():
    ap=argparse.ArgumentParser(description="Public F18/G24 only. Offline replay by default.")
    ap.add_argument("--live",action="store_true");ap.add_argument("--ack-public-fixture",action="store_true")
    ap.add_argument("--jarvis-cli",type=pathlib.Path,help="trusted existing Jarvis-Public.py path (live only)")
    ap.add_argument("--out",type=pathlib.Path,default=pathlib.Path("public-evidence.json"))
    ap.add_argument("--_worker",action="store_true",help=argparse.SUPPRESS)
    a=ap.parse_args()
    if a.live!=a.ack_public_fixture:ap.error("--live requires --ack-public-fixture, and vice versa")
    if a.jarvis_cli and not a.live:ap.error("--jarvis-cli permitted only with --live")
    if a._worker and not a.live:ap.error("worker requires explicit live acknowledgement")
    item,prompt,receipt,review=fixture()
    if a.live:
        path=a.jarvis_cli or (pathlib.Path(os.environ["JARVIS_PUBLIC_CLI"]) if "JARVIS_PUBLIC_CLI" in os.environ else None)
        if path is None or path.name.lower()!="jarvis-public.py" or not path.is_file():ap.error("provide the existing trusted Jarvis-Public.py via --jarvis-cli or JARVIS_PUBLIC_CLI")
        if a._worker:
            worker(path.resolve());return
    if a.out.exists():ap.error("output already exists; no repeated live dispatch")
    # Reserve before possible live call; a failed attempt cannot overwrite this record.
    a.out.parent.mkdir(parents=True,exist_ok=True)
    with a.out.open("x",encoding="utf-8") as f:json.dump({"status":"reserved","release":False,"reviewRequired":True},f)
    canonical={"item":item,"receipt":receipt,"review":review}
    if a.live:
        try:
            proc=subprocess.run([sys.executable,"-B",str(BASE/"live.py"),"--live","--ack-public-fixture","--jarvis-cli",str(path.resolve()),"--_worker"],stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=45)
            actual=json.loads(proc.stdout)
        except (subprocess.TimeoutExpired,ValueError,TypeError):actual={"status":"live_unavailable","business_output":None}
        raw=actual.get("business_output")
        try:raw=public_business(raw,item)
        except Exception:raw=None
        actual["business_output"]=raw
        fresh_review=decide(item,raw)
        actual["model_identity_note"]="requested_model_echo is CLI-reported default; actual_request_model and returned_model_identifiers are separately observed/provider-reported, not independently authenticated."
        result={"mode":"live","release":False,"reviewRequired":True,"signature":None,"fixture_id":item["id"],"input_sha256":sha(prompt),"candidate_import":{"item":item,"receipt":actual,"review":fresh_review},"import":None,"workbench_import_note":"New live output must be independently reviewed; frozen C bridge is canonical replay only."}
    else:
        result={"mode":"offline-replay-of-real-public-run","release":False,"reviewRequired":True,"signature":None,"fixture_id":item["id"],"input_sha256":sha(prompt),"import":canonical,"workbench_import_note":"Pinned original public business receipt; no fresh model call."}
    with a.out.open("w",encoding="utf-8") as f:json.dump(result,f,ensure_ascii=False,indent=2)
    print(json.dumps({"mode":result["mode"],"release":False,"reviewRequired":True,"workbench_import_available":result["import"] is not None},ensure_ascii=True))
if __name__=="__main__":main()
