"""Real localhost UI regression. Published examples only, no hidden evaluation data."""
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright

SOURCE = Path(__file__).with_name('regression06.json')
EXPECTED = {
    'smoke': (['请补测 S01','已核正常的 B'], 'J2.1 / J2.2，电阻档测 B1–B2'),
    'h8c4': (['A 路','换线','重新核验正常'], ''),
    'x4n8': (['只补测','参考件 G08 → B'], 'J2.1 / J2.2，电阻档测 B1–B2'),
    'k2v6': (['两项对照已齐','均为正常','未隔离','停止复测'], ''),
    'm7q2': (['请补测 R17 → 已核正常的 B'], 'J2.1 / J2.2，电阻档测 B1–B2'),
    'r5j1': (['B 路','R56 还是 R66'], ''),
    'p9t3': (['两项对照已齐','均为偏高','未隔离','停止复测'], ''),
}

def run(browser, ident, text):
    page=browser.new_page(viewport={'width':375,'height':780})
    page.goto('http://127.0.0.1:8765/')
    if text is None:
        text=page.evaluate('examples[0]')
    page.fill('#note',text)
    requests=[]
    page.on('request',lambda req:requests.append(req.url))
    record=dict(id=ident,raw=text,start_utc=datetime.now(timezone.utc).isoformat())
    t=time.monotonic_ns()
    try:
        with page.expect_response('**/extract',timeout=96000) as info:
            page.click('#model')
        response=info.value
        page.wait_for_selector('#result',timeout=96000)
        record.update(ms=round((time.monotonic_ns()-t)/1e6,3),http=response.status,
                      request=response.request.post_data_json,raw_response=response.text(),
                      action=page.text_content('#answer'),wiring=page.text_content('#wiring'),
                      displayed=page.inner_text('#result'),requests=requests)
        fields=response.json()
        record['fields']=fields
        record['facts']=page.evaluate('raw=>scan(raw)',text)
        expected,point=EXPECTED[ident]
        assert response.ok and record['request']['raw']==text and fields
        assert sum(x.endswith('/extract') for x in requests)==1
        assert sum(x.endswith('/board.json') for x in requests)==bool(point)
        assert all(x in record['action'] for x in expected)
        assert (point in record['wiring'] and 'pcb-net.json' in record['wiring']) if point else not record['wiring']
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        measured=[x for x in record['facts'] if x['kind']=='测量']
        assert len(fields)==len(measured)
        for f,m in zip(fields,measured):
            assert f['field']==m['result'] and f['quote']==m['quote']==text[f['start']:f['end']]
        if ident=='smoke':
            assert any(x['kind']=='未测' and x['channel']=='B' for x in record['facts'])
            assert all('还没' not in x['quote'] for x in fields)
        record['ok']=True
    except Exception as e:
        record.update(ok=False,error=repr(e))
    finally:
        page.close()
    return record

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    cases=[('smoke',None)]+json.loads(SOURCE.read_text())
    assert [c[0] for c in cases]==list(EXPECTED)
    results=[]
    for case in cases:
        result=run(browser,*case)
        print(json.dumps(result,ensure_ascii=False),flush=True)
        print(result['id'],result['ok'],result.get('action'),file=sys.stderr,flush=True)
        results.append(result['ok'])
    browser.close()
    if not all(results):sys.exit(1)
