"""Exercise the original page against a disposable, clearly named R1 test copy."""
import hashlib
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = 'http://127.0.0.1:8764/'
CROSS = 'S01 在 A 通道偏高。已知正常参考件在 A 通道也偏高。S01 还没拿去已核正常的 B 通道测。'
STOP = 'S01 在 A 通道偏高，换到已核正常的 B 通道仍偏高。已知正常参考件在 A 通道测量也偏高。'
ASK = '换件重测了，还是偏高。'


def exercise(page, root):
    page.goto(URL)
    assert page.request.get(URL+'board.json').json() == json.loads((ROOT/'evidence/r1-map.json').read_text())

    def check(title, note, expected, point=None, revision='R1'):
        page.fill('#revision', revision)
        page.fill('#note', note)
        assert page.is_hidden('#result')
        page.click('#check')
        page.wait_for_selector('#result', timeout=6000)
        action = page.inner_text('#answer')
        wiring = page.text_content('#wiring')
        assert note in page.inner_text('#basis')
        print(f'\n[{title} | {revision}] {note}\n{action}', flush=True)
        if wiring:
            print(wiring, flush=True)
        assert expected in action + wiring
        if point:
            assert point in wiring and 'Retest-AB-R1' in wiring and 'pcb-net.json' in wiring
        else:
            assert not re.search(r'[AB][12]|J[12]|电阻档', action + wiring)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')

    check('正确副本', CROSS, '请补测 S01', 'J2.1 / J2.2，电阻档测 B1–B2')
    check('两项齐', STOP, '停止复测')
    check('含糊', ASK, '先问换的是哪件')
    check('补参考件', 'S01在A通道偏高，换到已核正常的B通道正常', '只补测已知正常参考件',
          'J1.1 / J1.2，电阻档测 A1–A2')
    check('资格未知', 'S01在A通道偏高。已知正常参考件在A通道正常。', '先确认 B')
    check('板版输入不符', CROSS, '板版未知', revision='R2')
    check('变更前', CROSS, '请补测 S01', 'B1–B2')

    def fault(title, relative, change, reason):
        path = root / 'hardware/r1' / relative
        original = path.read_bytes()
        data = json.loads(original)
        change(data)
        path.write_text(json.dumps(data, ensure_ascii=False))
        print(f'\nTEST-ONLY {relative} SHA-256 {hashlib.sha256(path.read_bytes()).hexdigest()}')
        try:
            check(title, CROSS, reason)
            assert '点位未知' in page.inner_text('#wiring')
            assert '请补测' not in page.inner_text('#answer')
        finally:
            path.write_bytes(original)

    def remove_probe(doc):
        parts = doc['components']
        del parts[next(k for k, v in parts.items() if v['props']['Designator'] == 'B2')]

    fault('PCB 网表删除 B2', 'checks/pcb-net.json', remove_probe, '元件或引脚网络不一致')
    fault('工程改名 R2', 'Retest-AB-R1/Retest-AB-R1.eprj3',
          lambda d: d.update(name='Retest-AB-R2'), '工程名称或板版不符')
    fault('位置表 B1 错网', 'checks/placement.json',
          lambda d: next(row for row in d if row[0]=='B1').__setitem__(3,'A_IN'), '位置表与网表不一致')
    fault('仅重排原理图导出格式', 'checks/sch-net.json', lambda d: None, '摘要')
    check('恢复原文件', CROSS, '请补测 S01', 'B1–B2')
    page.route('**/board.json', lambda route: route.abort())
    check('读取失败', CROSS, '无法核验')
    print('\nPASS · 13 项页面检查，未调用模型。')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory(prefix='TEST-ONLY-retest-') as temp, sync_playwright() as pw:
        root = Path(temp)
        for name in ('index.html', 'extract.py', 'board.py'):
            shutil.copy(ROOT/name, root)
        shutil.copytree(ROOT/'hardware/r1', root/'hardware/r1')
        server = subprocess.Popen([sys.executable, '-B', 'extract.py'], cwd=root,
                                  stdout=subprocess.PIPE, text=True)
        try:
            assert server.stdout.readline().strip() == URL[:-1]
            browser = pw.chromium.launch(executable_path='/usr/bin/chromium')
            assert server.poll() is None, '8764 端口被占用，请关闭旧服务'
            exercise(browser.new_page(viewport={'width':375,'height':780}), root)
            browser.close()
        finally:
            server.terminate()
            server.wait()
