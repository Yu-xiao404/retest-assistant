"""Pre-release guard D. Human assertions, not verification of human truth."""
import json, re, hashlib, pathlib, argparse
FIELDS=("anomaly","backup","reference","sampleTest","referenceTest")
def normalise(p):
    if not isinstance(p,dict):return {}
    if "initial" in p:
        return {"anomaly":p.get("initial"),"backup":{"channel":(p.get("backup") or {}).get("channel"),"eligible":(p.get("backup") or {}).get("state"),"quote":(p.get("backup") or {}).get("quote")},"reference":{"id":(p.get("reference") or {}).get("id"),"normal":(p.get("reference") or {}).get("state"),"quote":(p.get("reference") or {}).get("quote")},"sampleTest":p.get("cross"),"referenceTest":p.get("reference_original")}
    return {k:p.get(k) for k in FIELDS}
def valid_id(x):return isinstance(x,str) and re.fullmatch(r"[A-Za-z0-9_-]{1,64}",x) is not None
def channel(x):return x in ("A","B")
def source_binding(key,val,review,source):
    if not isinstance(val,dict) or not isinstance(review,dict) or review.get("checked") is not True:return None
    quote=val.get("quote")
    if not isinstance(quote,str) or not quote.strip():return None
    src=source.get("text","")
    if quote in src:
        origin={"kind":"original","locator":"original:"+source["id"],"text":quote}
    else:
        ext=review.get("supplement")
        if not isinstance(ext,dict) or not isinstance(ext.get("locator"),str) or not ext["locator"].strip() or not isinstance(ext.get("text"),str) or quote not in ext["text"]:return None
        origin={"kind":"supplement","locator":ext["locator"],"text":quote}
    if key!="backup":
        if not valid_id(val.get("id")) or val["id"] not in quote:return None
    if key!="reference":
        if not channel(val.get("channel")) or val["channel"] not in quote:return None
    return origin
def temporal_binding(review,source,cell):
    # Independent, operator-attested measurement-time qualification record.
    # Bare checkbox/current eligibility, or merely repeating the measurement quote, is insufficient.
    ev=review.get("temporalEvidence")
    if review.get("atMeasurementCurrent") is not True or not isinstance(ev,dict):return None
    if set(ev)!={"record_kind","qualificationAtMeasurement","id","channel","locator","quote"}:return None
    if ev["record_kind"]!="measurement_time_qualification" or ev["qualificationAtMeasurement"]!="valid":return None
    if ev["id"]!=cell.get("id") or ev["channel"]!=cell.get("channel"):return None
    q=ev["quote"]; loc=ev["locator"]
    if not isinstance(q,str) or not q.strip() or not isinstance(loc,str) or not loc.strip():return None
    if q==cell.get("quote") or ev["id"] not in q or ev["channel"] not in q:return None
    if loc=="original:"+source["id"]:
        if q not in source["text"]:return None
    else:
        ext=review.get("supplement")
        if not isinstance(ext,dict) or ext.get("locator")!=loc or not isinstance(ext.get("text"),str) or q not in ext["text"]:return None
    return ev
def evaluate(source,model_draft,reviews,board_revision=None):
    if not isinstance(source,dict) or not isinstance(source.get("id"),str) or not isinstance(source.get("text"),str):
        raise ValueError("source id and text required")
    reviews=reviews if isinstance(reviews,dict) else {}
    p=model_draft.get("prediction",model_draft) if isinstance(model_draft,dict) else {}
    model_facts=normalise(p)
    checked={};changes=[];origins={};questions=[];actions=[];effective={}
    def ask(q):
        if q not in questions:questions.append(q)
    for k in FIELDS:
        review=reviews.get(k,{})
        if not isinstance(review,dict):review={}
        v=review.get("value")
        evidence=source_binding(k,v,review,source)
        if evidence:
            checked[k]=v;origins[k]=evidence
            if model_facts.get(k)!=v:changes.append({"field":k,"before":model_facts.get(k),"after":v,"source":evidence})
    a=checked.get("anomaly",{});r=checked.get("reference",{});b=checked.get("backup",{})
    orig=a.get("channel");alt="B" if orig=="A" else "A" if orig=="B" else None
    sample=a.get("id");ref=r.get("id")
    if not a:ask("确认异常件编号和原始异常通道")
    if not r or r.get("normal")!="yes":ask("确认参考件是否为已知正常参考件并核对编号")
    if a and r and sample==ref:ask("确认异常件与正常参考件是不同实体")
    if not b or b.get("channel")!=alt or b.get("eligible")!="yes":ask("确认备用"+(alt or "")+"通道在当前工况资格有效")
    for k,role,target,route in (("sampleTest","异常件",sample,alt),("referenceTest","参考件",ref,orig)):
        rv=reviews.get(k,{})
        if not isinstance(rv,dict):rv={}
        v=checked.get(k,{})
        draft=model_facts.get(k) or {}
        name=target or (draft.get("id") if isinstance(draft,dict) else None) or "（编号待核）"
        route_name=route or (draft.get("channel") if isinstance(draft,dict) else None) or "（通道待核）"
        status="unknown"
        resolved_target=bool(target and route and v.get("id")==target and v.get("channel")==route)
        # Each separate user review, not the model's missing/done field, decides a cell.
        if resolved_target and v.get("state")=="done":
            if k!="sampleTest" or temporal_binding(rv,source,v) is not None:
                status="done"
            else:ask("确认"+role+name+"在"+route_name+"实测当时的工况资格是否已确认有效")
        elif resolved_target and v.get("state")=="missing" and rv.get("missingConfirmation")=="explicit_not_done":
            status="missing"
        else:
            ask("确认"+role+name+"在"+route_name+"是否已实际测量")
        effective[k]={"id":target,"channel":route,"state":status,"human_checked":k in checked,"missingConfirmation":rv.get("missingConfirmation"),"source":origins.get(k),"atMeasurementCurrent":rv.get("atMeasurementCurrent") if k=="sampleTest" else None,"temporalEvidence":temporal_binding(rv,source,v) if k=="sampleTest" and v else None}
    if questions:
        decision="ask"
    else:
        for k,role in (("sampleTest","sample"),("referenceTest","reference")):
            fact=effective[k]
            if fact["state"]=="missing":actions.append({"role":role,"id":fact["id"],"channel":fact["channel"]})
        decision="dispatch" if actions else "stop"
    can_lookup=decision=="dispatch" and len(actions)==1 and board_revision=="R1"
    return {"release":False,"reviewRequired":True,"signature":None,"source":source,"model_draft":model_draft,"human_review":{"checked_fields":checked,"sources":origins,"cell_resolution":effective,"changes":changes,"operator_assertions_only":True},"draft":{"decision":decision,"actions":actions,"questions":questions},"board":{"revision":board_revision,"can_lookup_static_reference":can_lookup,"reference":None,"release":False,"reason":"requires independent R1 source lookup" if can_lookup else "not uniquely supported or version not selected"}}
def main():
    ap=argparse.ArgumentParser();ap.add_argument("input",type=pathlib.Path);ap.add_argument("output",type=pathlib.Path);args=ap.parse_args()
    x=json.loads(args.input.read_text(encoding="utf-8-sig"))
    result=evaluate(x["source"],x["model_draft"],x.get("reviews"),x.get("board_revision"))
    with args.output.open("x",encoding="utf-8") as f:json.dump(result,f,ensure_ascii=False,indent=2)
if __name__=="__main__":main()
