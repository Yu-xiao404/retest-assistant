"""Automated browser smoke test; not a human/physical test."""
import json, os, pathlib, socket, subprocess, tempfile, time
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent.parent
FAKE="""const H=require('./jarvis_first/workbench/host.cjs'),fs=require('fs');
const q=['练习编号 SZ740 在 A 路初测偏高。','B 路用标准负载实测正常，之后未改线。','参考件 RR281 独立实测正常。','SZ740 在 B 路已完成复测，工况未变。','RR281 明确本轮未在 A 路复测。'];
const item={id:'browser-sim-test-only',text:q.join('')};
const facts={id:item.id,initial:{id:'SZ740',channel:'A',quote:q[0]},backup:{channel:'B',state:'yes',quote:q[1]},reference:{id:'RR281',state:'yes',quote:q[2]},cross:{id:'SZ740',channel:'B',state:'done',quote:q[3]},reference_original:{id:'RR281',channel:'A',state:'missing',quote:q[4]}};
fs.writeFileSync(process.argv[1],JSON.stringify(H.draft(item,facts)));"""
def run():
 with tempfile.TemporaryDirectory(prefix='host-ui-sim-') as d:
  pending=pathlib.Path(d)/'pending.json'
  subprocess.check_call(['node','-e',FAKE,str(pending)],cwd=ROOT)
  with socket.socket() as s:
   s.bind(('127.0.0.1',0)); port=s.getsockname()[1]
  env={**os.environ,'RETEST_HOST_BROWSER_SIMULATION':'1'}
  srv=subprocess.Popen(['node','mobile/host-review.cjs',str(pending),str(port)],cwd=ROOT,env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
  try:
   ready=srv.stdout.readline();assert 'Host pending review' in ready,ready
   with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,accept_downloads=True)
    p.set_default_timeout(15000);errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto('http://127.0.0.1:'+str(port));p.wait_for_selector('#option-A')
    assert '自动化模拟操作' in p.inner_text('#modelStatus')
    assert '0 / 5' in p.inner_text('#progress') and p.locator('#make').count()==0
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    p.tap('#option-A');p.tap('#option-yes');p.tap('#option-yes')
    p.locator('#current details summary').click();p.tap('#useOriginal');p.check('#atMeasurement')
    p.tap('#option-done');assert '4 / 5' in p.inner_text('#progress') and p.locator('#make').count()==0
    p.tap('#option-missing');p.wait_for_selector('#make:not([disabled])')
    assert '只补 RR281' in p.inner_text('#title')
    assert 'R1 静态参照' in p.inner_text('#hint') and '未签认' in p.inner_text('#progress')
    p.tap('#make');p.wait_for_selector('#download')
    assert '尚未发起下载' in p.inner_text('#phase')
    with p.expect_download() as dl:p.tap('#download')
    data=json.loads(dl.value.path().read_bytes())
    assert data['simulationOnly'] and data['signature'] is None and data['release'] is False and data['board']['reference']
    assert data['operatorSignatureVerified'] is False and data['draft']['actions'][0]['id']=='RR281'
    assert '已发起下载' in p.inner_text('#phase')
    p.tap('#row4');assert p.locator('#download').count()==0
    p.tap('#option-missing');p.wait_for_selector('#make:not([disabled])');p.tap('#make');p.wait_for_selector('#download')
    pending.write_bytes(pending.read_bytes()+b' ')
    p.tap('#download');p.wait_for_function("document.querySelector('#phase').textContent.includes('下载取消')")
    assert not errors,errors
    print(json.dumps({'browserVersion':b.version,'viewport':[390,844],'test':'synthetic-automated-browser-smoke','simulatedOnly':True,'checks':['empty_default','mobile_layout','no_partial_receipt','specific_suggestion_and_verified_R1_static_points','generated_not_downloaded','actual_download_bytes_unsigned','modify_invalidates_old_ticket','pending_file_changed_download_blocked'],'errors':errors},ensure_ascii=False))
    b.close()
  finally:
   srv.terminate();srv.wait(timeout=8)
if __name__=='__main__':run()
