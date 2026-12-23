from playwright.sync_api import sync_playwright
from pathlib import Path
import sys, json, time
base=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:3077'
out=Path(sys.argv[2] if len(sys.argv)>2 else 'evidence')
out.mkdir(exist_ok=True)
checks=[]
errors=[]
def record(name,**data):
 checks.append(dict(test=name,**data))
 print(name,flush=True)
def go(n):
 assert p.goto(base+'/study/'+str(n)).status==200
 p.wait_for_selector('#origin')
 assert p.input_value('#origin')=='' and p.inner_text('#progress')=='已核对 0 / 5'
 assert p.locator('input,textarea').count()==0
 assert p.text_content('#source p')==cases[n-1]['source']
def checklayout():
 p.evaluate("document.activeElement.blur();window.scrollTo(0,0)")
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert p.evaluate("""[...document.querySelectorAll('button,select,a,summary')].filter(t=>t.offsetWidth).every(t=>t.getBoundingClientRect().height>=44 && t.getBoundingClientRect().right<=innerWidth+1)""")
 assert p.evaluate("""[...document.querySelectorAll('#current,#overview,.quote')].filter(e=>e.offsetWidth).every(e=>e.getBoundingClientRect().bottom<innerHeight)""")
def shot(label):
 checklayout();p.screenshot(path=out/(label+'.png'))
def waiting():
 assert '核对完成' not in p.inner_text('body') and p.is_hidden('#receipt')
 assert not p.locator('#download,#make').count() and '静态参照' not in p.inner_text('body')
def step(j,c):
 assert c['q'][j] in p.inner_text('.quote')
 if j==0:p.select_option('#origin',c['o'])
 else:p.tap('#confirm')
def finish(c,start=0):
 for i in range(start,5):
  checklayout();waiting()
  step(i,c)
 p.wait_for_function("!document.querySelector('#title').textContent.includes('正在核验')")
 checklayout()
def ticket(n):
 assert p.inner_text('#phase')=='尚未生成 · 未发起下载'
 assert p.locator('#download').count()==0
 p.tap('#make')
 p.wait_for_selector('#download')
 assert p.inner_text('#phase')=='小票已生成 · 未发起下载'
 if n==3 and '未发起下载' in p.inner_text('#phase'):shot('after-3-generated')
 with p.expect_download() as dl:p.tap('#download')
 assert p.inner_text('#phase')=='小票已生成 · 已发起下载'
 raw=dl.value.path().read_bytes()
 t=json.loads(raw)
 assert not t['release'] and t['signature'] is None and t['record']==cases[n-1] and t['reviewRequired']
 with p.expect_download() as dl:p.tap('#download')
 assert raw==dl.value.path().read_bytes()
 return t
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium')
 p=b.new_page(viewport=dict(width=390,height=844),has_touch=True,is_mobile=True)
 p.set_default_timeout(20000)
 p.on('pageerror',lambda ex:errors.append(str(ex)))
 p.on('response',lambda r:errors.append((r.url,r.status)) if r.status>=400 and 'favicon' not in r.url else None)
 cases=p.request.get(base+'/cases').json()
 assert [c['source'] for c in cases[:3]]==[json.loads(x)['record'] for x in open('baseline/study/sessions.jsonl')]
 expected=[('A','ask','P52','A'),('B','stop',None,None),('B','suggest','V62','A'),('B','ask','W17','B'),('A','stop',None,None),('A','suggest','U57','B'),('A','ask','Y14','B'),('B','ask',None,None),('A','suggest','Q89','A'),('B','ask',None,None)]
 for n,(c,(origin,kind,obj,ch)) in enumerate(zip(cases,expected),1):
  go(n)
  assert c['o']==origin
  if n<=3:shot('after-'+str(n)+'-start')
  p.select_option('#origin',c['alt']);waiting()
  assert '请核实' in p.inner_text('#title') and p.locator('#confirm').count()==0
  step(0,c)
  p.tap('#doubt');waiting()
  assert '请核实' in p.inner_text('#title')
  for j in (1,2):step(j,c)
  if n in [3,6]:shot('after-'+str(n)+'-partial')
  finish(c,3)
  title=p.inner_text('#title')
  if kind=='ask':
   waiting()
   if obj:assert title==f'{obj} 本轮已在 {ch} 路复测吗？'
   else:assert '核实' in title
  else:
   if kind=='stop':assert title=='两项已测，停止追加' and '不代表测得正常' in p.inner_text('#hint')
   else:assert title==f'只补 {obj} → {ch} 路' and '静态参照' in p.inner_text('#hint')
   if n==3:shot('after-3-reviewed')
   t=ticket(n)
   assert t['decision']==kind and [(k['id'],k['channel']) for k in t['actions']]==([] if not obj else [(obj,ch)])
   if kind=='suggest':
    assert t['points']['probes']==[ch+'1',ch+'2']
   else:assert t['points']==None
   if n==3:(out/'test-ticket-03.json').write_text(json.dumps(t,indent=2,ensure_ascii=False))
  p.wait_for_timeout(350)
  shot('after-'+str(n))
  p.tap('#row3');waiting()
  assert p.inner_text('#progress')=='已核对 4 / 5'
  p.tap('#doubt');waiting()
  record('case-%02d'%n,title=title,decision=kind,wrongOriginBlocked=True,disputeBlocked=True,download=kind!='ask')
 for width,height in [(320,568),(360,740),(390,844),(430,932),(768,1024)]:
  p.set_viewport_size(dict(width=width,height=height))
  for n in [1,2,3,4,5,6]:
   go(n)
   finish(cases[n-1])
   if width==320 and n==4:shot('narrow')
  record('layout-%d'%width,viewport=[width,height],cases=6)
 p.set_viewport_size(dict(width=390,height=844))
 go(3)
 for j in range(4):step(j,cases[2])
 waiting()
 p.select_option('#choose','4')
 p.wait_for_url('**/study/4')
 assert p.input_value('#origin')=='' and 'V62' not in ''.join(p.inner_text(k) for k in ['#overview','#current','#list']) and p.is_hidden('#receipt')
 record('switch-reset')
 for n,c in enumerate(cases,1):
  ans=dict(origin=c['o'],backup='valid' if c['eligible'] else 'unknown',reference='normal' if c['normal'] else 'unknown',cross=c['cross'],back=c['back'])
  for bad in [{},dict(ans,origin=c['alt']),dict(ans,cross='missing' if c['cross']!='missing' else 'done'),dict(ans,back='missing' if c['back']!='missing' else 'done'),dict(ans,reference='doubt'),dict(ans,backup='doubt'),dict(ans,extra='override')]+([ans] if expected[n-1][1]=='ask' else []):
   for api in ['review','ticket']:
    r=p.request.post(base+'/'+api,data={'id':n,'answers':bad})
    x=r.json()
    assert x['decision']=='ask' and x['points'] is None and x['actions']==[] and not x['release']
    if api=='ticket':assert r.status in [400,409]
 record('server-negative',requests=150)
 go(6)
 p.route('**/ticket',lambda route:route.abort())
 finish(cases[5]);p.tap('#make');p.wait_for_function("document.querySelector('#phase').textContent.includes('失败')")
 assert not p.locator('#download').count()
 p.unroute('**/ticket')
 record('ticket-interruption')
 go(3)
 for i in range(5):step(i,cases[2])
 p.tap('#row1');p.wait_for_timeout(550);waiting()
 record('invalidate-during-review')
 assert not errors,errors
 assert len(checks)==19
 (out/'results.json').write_text(json.dumps(dict(browser=b.version,checks=checks,errors=errors),ensure_ascii=False,indent=2))
