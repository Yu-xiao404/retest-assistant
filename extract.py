"""Local text extraction only. Serve a fixed page, no file browsing or logs."""
import hashlib
import json
import sys
from pathlib import Path
from http.server import BaseHTTPRequestHandler, HTTPServer
from board import read_board

SHA = '6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e'
HOST = '127.0.0.1:8765'
PROMPT = """你是中文电阻复测记录的抽取器。用户给出完整交班和目标片段。只提取目标片段中实际测得的阻值结果，不要给建议。只答偏高、正常或不明。
“已核正常的通道”“合格的参考件”是测试条件，不能当作实测结果。以片段里对读数的描述为准。高于标称值就是偏高。未测试或没有结果答不明。
例：在已验好的通道测，读数仍高 → 偏高
例：把合格件接回，结果正常 → 正常
例：准备明天量 → 不明"""

def load_model(path):
    from llama_cpp import Llama
    h = hashlib.sha256()
    with open(path,'rb') as f:
        for chunk in iter(lambda:f.read(1048576), b''):
            h.update(chunk)
    if h.hexdigest()!=SHA:
        raise ValueError('模型校验不符')
    return Llama(model_path=path,n_ctx=2048,n_threads=3,n_threads_batch=3,verbose=False)

def extract(model, payload):
    """Keep the intact note in every prompt. Never truncate a handover silently."""
    from llama_cpp import LlamaGrammar
    raw, targets = payload['raw'], payload['targets']
    if (not isinstance(raw,str) or not 0 < len(raw) <= 2000 or '<|' in raw
            or not isinstance(targets,list) or not targets):
        raise ValueError('invalid record')
    # Ordered non-overlapping spans, measured in browser UTF-16 code units.
    encoded = raw.encode('utf-16-le')
    cursor = 0
    for target in targets:
        start, end, quote = target['start'],target['end'],target['quote']
        if not (cursor <= start < end <= len(encoded)//2 and
                encoded[2*start:2*end].decode('utf-16-le') == quote):
            raise ValueError('unanchored target')
        cursor = end
    prefix = f'<|im_start|>system\n{PROMPT}<|im_end|>\n<|im_start|>user\n完整交班：{raw}\n目标片段：'
    results = []
    for target in targets:
        quote = target['quote']
        prompt = prefix + quote + '<|im_end|>\n<|im_start|>assistant\n'
        if len(model.tokenize(prompt.encode(), special=True))+16 > model.n_ctx():
            raise ValueError('context limit')
        grammar = LlamaGrammar.from_string('root ::= "正常" | "偏高" | "不明"',verbose=False)
        reply = model(prompt, max_tokens=16, temperature=0, seed=42, grammar=grammar)
        field = reply['choices'][0]['text']
        if field not in ('正常','偏高','不明'):
            raise ValueError('invalid model field')
        results.append(dict(start=target['start'],end=target['end'],quote=quote,field=field))
    return results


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
            if not 0<length<=65536: raise ValueError()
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
