"""构建主持人和参与者分开的打印材料，并检查本地页面。"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import csv
import os

os.chdir(Path(__file__).resolve().parent)
style="""<meta charset="UTF-8"><style>
@page{size:A4;margin:17mm}body{margin:0;color:#163441;font:12pt/1.65 'Noto Sans CJK SC'}
h1{font-size:24pt;margin:5mm 0}h2{font-size:15pt;color:#00665e;margin:7mm 0 2mm}
header{font-size:11pt;color:#00665e;border-bottom:2px solid;padding-bottom:2mm}
article{border-bottom:1px dashed #799896;height:40mm;box-sizing:border-box;padding:4mm 2mm}
strong{color:#07645d;font-size:10pt;display:block;margin-bottom:2mm}
table{border-collapse:collapse;width:100%;font-size:11pt}td,th{padding:2mm;border-bottom:1px solid #c3d3d1;text-align:left}th{background:#e1eeeb}
section{break-before:page}p{margin:1mm 0 3mm}
</style>"""
paper="""<header>异常复测漏项助手　 /　 纸卡组　　01　 双通道对照</header>
<h1>交班后，下一步做什么？</h1>
<p>先说一项动作，再指出支持它的交班原句。只使用已记录的信息。</p>
<h2>01　认清原记录</h2>
<p>待测件 ________　　原通道 ________　　原结果 ________</p>
<p>换了哪件、在哪条通道测的？若身份或原始异常不明确，先问清楚。记录矛盾、读数不稳或对照资格不明，先核对，保持未隔离。</p>
<h2>02　按样件和通道各核一次</h2>
<table><tr><th>对照</th><th>已记录的结果</th></tr>
<tr><td>① 同一待测件 → 已核正常的另一通道</td><td>□ 正常　□ 偏高　□ 缺</td></tr>
<tr><td>② 已知正常参考件 → 原通道</td><td>□ 正常　□ 偏高　□ 缺</td></tr></table>
<p>只缺一项就补那项。两项都缺时先做①。仅说“重测过”不能算作完成。</p>
<h2>03　两项都有结果再查表</h2>
<table><tr><th>① 同件换通道</th><th>② 参考件走原通道</th><th>下一步</th></tr>
<tr><td>正常</td><td>偏高</td><td>优先核查原测量路径</td></tr>
<tr><td>偏高</td><td>正常</td><td>优先核查待测件</td></tr>
<tr><td>正常</td><td>正常</td><td>未隔离，保留记录</td></tr>
<tr><td>偏高</td><td>偏高</td><td>未隔离，保留记录</td></tr></table>
<h2>04　交班</h2>
<p>下一步　________________________________________________</p>
<p>依据　　________________________________________________</p>
<p>含数字时，须三笔 Ω 原数、两路实测区间齐全且标签一致才分流。仅用于模拟件，不放行。</p>"""
cards=[]
for k,(a,b) in enumerate([('A','B'),('B','A')]):
    for i in range(6):
        n=k*6+i
        s='S'+str([32,67,14,58,43,96,26,85,71,49,15,63][n])
        start=f'{s} 在 {a} 通道偏高。'
        x=f'{s} 在已核正常的 {b} 通道'
        y=f'已知正常参考件在 {a} 通道'
        note=[start+y+'偏高。',start+x+'正常。',start+y+'正常。',start+x+'偏高。',
              ['换了一件重测，还是偏高。','换件再测了，结果仍偏高。'][k],start+x+'偏高。'+y+'偏高。'][i]
        key=['cross','ref','cross','ref','ask','same'][i]
        answer=[s+' → '+b,'参考件 → '+a,s+' → '+b,'参考件 → '+a,'问哪件、哪条通道','未隔离，不重复'][i]
        end=['优先核查路径','优先核查路径','优先核查样件','优先核查样件','未隔离','未隔离'][i]
        cards.append(('K'+str([38,91,57,24,76,45,62,17,84,53,29,96][n]),note,key,answer,end))
order=[0,7,8,3,4,11,1,6,9,2,5,10]
for side in range(2):
    arm=order[side::2]
    assert sorted(i%6 for i in arm)==list(range(6))
    assert sorted(sum(i//6==c and i%6!=4 for i in arm) for c in (0,1))==[2,3]
questions=''.join(f'<article><strong>{cards[i][0]}　 /　 排练用虚构交班　　答下一步及原句依据</strong>{cards[i][1]}</article>' for i in order)
answers='<header>主持人保管　 /　 仅供排练 v0.4　　不得发给参与者</header><h1>双通道对照 · 首答评分</h1><table><tr><th>题号</th><th>首答动作</th><th>预设补齐后</th><th>甲组工具</th></tr>'
for j,i in enumerate(order):
    c=cards[i]
    answers+=f'<tr><td>{c[0]}</td><td>{c[3]}</td><td>{c[4]}</td><td>{"助手" if j%2 else "纸卡"}</td></tr>'
answers+='''</table><h2>发题与计分</h2>
<p>剪开题卡，按表逐张发。乙组反转工具分配。每人每题只见一次，前六题与后六题分轮，中途不揭答案。两种工具给相同原文、原数及基线，计入录入时间。正式盲测另用独立留出题和 schedule.py。</p>
<p>从揭题到首答计秒。首答动作与对象正确且能引用依据才得分。无依据定性、放行或分流错误记误判。重复已做或无关测量计无效次数，未做实物试验的栏留空。</p>
<p>补齐后列为模拟预期，不能据此给缺项题判根因。实物另测，先验基线。每轮分别比较正确率、误判率、中位秒数和每题无效次数。详见 README。</p>'''
with open('questions.csv','w',encoding='utf-8-sig',newline='') as f:
    w=csv.writer(f)
    w.writerow(['题号','虚构交班原文'])
    for i in order:w.writerow(cards[i][:2])
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium')
    page=browser.new_page(viewport={'width':375,'height':780},offline=True)
    page.set_content(Path('../index.html').read_text())
    for code,note,key,answer,end in cards:
        page.fill('#note',note)
        assert page.is_hidden('#result')
        page.click('#check')
        assert page.evaluate('s=>assess(s).code',note)==key,code
        assert page.is_visible('#result') and page.inner_text('#basis')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    for i in range(1,6):
        page.get_by_text('案例 0'+str(i)).click()
        assert page.is_visible('#answer')
    page.click('#clear')
    assert page.is_hidden('#result') and not page.input_value('#note')
    print('离线页面通过 12 张题卡、5 个示例及清空测试')
    for name,body in [('paper',paper),('cards',questions),('key',answers)]:
        page.set_content(style+body)
        page.pdf(path=name+'.pdf',prefer_css_page_size=True,print_background=True)
    browser.close()
