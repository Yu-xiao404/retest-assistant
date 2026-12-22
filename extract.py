"""Local text extraction only. Serve a fixed page, no file browsing or logs."""
import hashlib
import json
import sys
from pathlib import Path
from http.server import BaseHTTPRequestHandler, HTTPServer
from board import read_board

SHA = '6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e'
HOST = '127.0.0.1:8765'
PROMPT = """提取一条复测短句的三个字段，对象、通道和结果。输出格式为对象+通道+结果。不要解释。
对象为参考件仅当原文说参考件，否则为待测件。同件就是待测件。已核正常指通道资格，结果看句尾。缺、差、没测时结果为待测。
示例
S88在B通道偏高 → 待测件B偏高
已知正常参考件在B通道正常 → 参考件B正常
同件换A还是偏高 → 待测件A偏高
仅差参考件走B → 参考件B待测"""

def load_model(path):
    from llama_cpp import Llama
    h = hashlib.sha256()
    with open(path,'rb') as f:
        for chunk in iter(lambda:f.read(1048576), b''):
            h.update(chunk)
    if h.hexdigest()!=SHA:
        raise ValueError('模型校验不符')
    return Llama(model_path=path,n_ctx=2048,n_threads=3,n_threads_batch=3,verbose=False)

def extract(model, lines):
    from llama_cpp import LlamaGrammar
    if not isinstance(lines,list) or not 1<=len(lines)<=6 or not all(
            isinstance(x,str) and 0<len(x)<=120 and '<|' not in x for x in lines):
        raise ValueError()
    roles=[obj+c+r for obj in ('待测件','参考件') for c in 'AB'
           for r in ('正常','偏高','待测')]+['未知']
    result=[]
    for q in lines:
        # Do not let a sample ID turn into an unmentioned reference.
        choices=[s for s in roles if not s.startswith("参考件") or "参考件" in "".join(q.split())]
        grammar="root ::= "+" | ".join(json.dumps(s,ensure_ascii=False) for s in choices)
        prompt=f'<|im_start|>system\n{PROMPT}<|im_end|>\n<|im_start|>user\n{"".join(q.split())} →<|im_end|>\n<|im_start|>assistant\n'
        reply=model(prompt,max_tokens=16,temperature=0,seed=42,
                    grammar=LlamaGrammar.from_string(grammar,verbose=False))
        field=reply['choices'][0]['text']
        if field not in roles: raise ValueError()
        result.append({'quote':q,'field':field})
    return result

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def send(self,body,mime):
        self.send_response(200)
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        if self.headers.get('Host')!=HOST:
            return self.send_error(404)
        if self.path=='/board.json':
            return self.send(json.dumps(read_board()).encode(),'application/json')
        if self.path!='/':
            return self.send_error(404)
        self.send(Path(__file__).with_name('index.html').read_bytes(),'text/html')
    def do_POST(self):
        if (model is None or self.path!='/extract' or self.headers.get('Host')!=HOST or
            self.headers.get('Origin')!='http://'+HOST or
            self.headers.get('Content-Type')!='application/json'):
            return self.send_error(403)
        try:
            length=int(self.headers['Content-Length'])
            if not 0<length<=8192: raise ValueError()
            result=extract(model,json.loads(self.rfile.read(length)))
        except Exception:
            return self.send_error(422)
        self.send(json.dumps(result).encode(),'application/json')

if __name__=='__main__':
    model=load_model(sys.argv[1]) if len(sys.argv)>1 else None
    if model is None:
        HOST='127.0.0.1:8764'
    with HTTPServer(('127.0.0.1',int(HOST.split(':')[1])),Handler) as server:
        print('http://'+HOST,flush=True)
        server.serve_forever()
