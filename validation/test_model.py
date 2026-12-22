"""Run against extract.py on localhost. All inputs are synthetic."""
from playwright.sync_api import sync_playwright
import json

cases=[
 ('S01在A通道偏高（100Ω），S01在已核正常的B通道正常（200Ω），已知正常参考件在A通道偏高（100Ω）','hold'),
 ('S01在A通道偏高，同件换 B 正常、只缺参考件回 A','ref'),
 ('S01在A通道偏高，同件转到已核正常的B通道正常，已知正常参考件回A偏高','path'),
 ('S12在B通道偏高，S12在已核正常的A通道正常，已知正常参考件在B通道偏高','path'),
 ('S01在A通道偏高，同件换 B 正常，已知正常参考件回A偏高','hold'),
 ('S01在A通道偏高（200 Ω），S01在已核正常的B通道正常（100 mV），已知正常参考件在A通道偏高（200 Ω）','hold')]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium')
    page=browser.new_page(viewport={'width':375,'height':780})
    page.goto('http://127.0.0.1:8765/')
    page.click('summary:text("登记本次")')
    for channel in 'AB':
        page.fill('#band'+channel,'98,102,197,203')  # synthetic fixtures only
    for raw,code in cases:
        page.fill('#note',raw)
        with page.expect_response('**/extract',timeout=95000) as info:
            page.click('#model')
        fields=info.value.json()
        page.wait_for_selector('#result')
        r=page.evaluate('([s,f])=>assess(s,bands(),f)',[raw,fields])
        print(json.dumps(r,ensure_ascii=False),flush=True)
        if raw==cases[0][0]:assert '判级' in r['action']
        assert page.inner_text('#answer')==r['action'] and r['code']==code
        assert all(x['quote'] in page.inner_text('#basis') for x in fields)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.route('**/extract',lambda route:route.abort())
    page.click('#model')
    page.wait_for_selector('#result')
    assert '抽取失败' in page.inner_text('#answer')
    browser.close()
