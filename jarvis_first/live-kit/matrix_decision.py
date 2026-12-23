import json, re
def parse_json(text):
    if not isinstance(text,str):raise ValueError("non-text reply")
    def checked(pairs):
        o={}
        for k,v in pairs:
            if k in o:raise ValueError("duplicate key")
            o[k]=v
        return o
    return json.loads(text,object_pairs_hook=checked)
def require(p,msg):
    if not p:raise ValueError(msg)
def decide(row,raw):
    result={"id":row["id"],"release":False,"reviewRequired":True,"action":"ask","actions":[],"issues":[]}
    try:
        p=parse_json(raw); result["prediction"]=p
        require(isinstance(p,dict) and set(p)=={"id","initial","backup","reference","cross","reference_original"} and p["id"]==row["id"],"结构或题号不符")
        text=row["text"]
        fields={"initial":{"id","channel","quote"},"backup":{"channel","state","quote"},"reference":{"id","state","quote"},"cross":{"id","channel","state","quote"},"reference_original":{"id","channel","state","quote"}}
        for k,keys in fields.items():
            x=p[k];require(isinstance(x,dict) and set(x)==keys,"字段不符:"+k)
            if x.get("id") is not None:
                require(isinstance(x["id"],str) and re.fullmatch(r"[A-Za-z0-9_-]+",x["id"]) and x["id"] in text,"编号未见于原文:"+k)
            q=x["quote"]
            require(q is None or isinstance(q,str) and bool(q) and q in text,"引文未见于原文:"+k)
            if k in ("backup","reference"):
                require(x["state"] in ("yes","no","unknown","conflict"),"资格枚举错误:"+k)
            if k in ("cross","reference_original"):
                require(x["state"] in ("done","missing","unknown","conflict"),"复测枚举错误:"+k)
            if k=="initial" or x.get("state") in ("yes","no","done","missing","conflict"):require(q is not None,"缺少已有事实引文:"+k)
        a=p["initial"];b=p["backup"];r=p["reference"];c=p["cross"];o=p["reference_original"]
        require(a["id"] is not None and a["channel"] in ("A","B"),"确认异常件编号与原路")
        orig=a["channel"];alt="B" if orig=="A" else "A"
        require(b["channel"]==alt,"确认另一通道为"+alt)
        require(r["id"]!=a["id"],"异常件与参考件身份不能相同")
        require(c["id"]==a["id"] and c["channel"]==alt,"确认异常件"+a["id"]+"在"+alt+"的复测格")
        require(o["id"]==r["id"] and o["channel"]==orig,"确认参考件与原路"+orig+"复测格")
        if b["state"]!="yes":
            result["issues"]=["确认"+alt+"当前工况资格是否有效"];return result
        if r["state"]!="yes" or r["id"] is None:
            result["issues"]=["确认"+(r["id"] or "参考件")+"是否为已知正常参考件"];return result
        for cell,label in ((c,"异常件"),(o,"参考件")):
            if cell["state"] in ("unknown","conflict"):
                result["issues"]=["确认"+label+cell["id"]+"在"+cell["channel"]+"是否实际测量"];return result
        for cell,role in ((c,"sample"),(o,"reference")):
            if cell["state"]=="missing":
                result["actions"].append({"role":role,"id":cell["id"],"channel":cell["channel"]})
        result["action"]="dispatch" if result["actions"] else "stop"
    except (ValueError,TypeError,KeyError) as ex:
        result["issues"]=["人工核验："+str(ex)]
    return result
