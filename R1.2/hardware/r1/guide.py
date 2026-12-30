"""Optional PDF build, using Playwright with Chromium and Noto Sans CJK SC."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import base64, os
os.chdir(Path(__file__).resolve().parent)
board=Path('board.svg').read_text()
sch=base64.b64encode(Path('schematic.png').read_bytes()).decode()
html="""<!doctype html><meta charset=utf-8>
<style>
@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;color:#17373a;font:11pt/1.65 'Noto Sans CJK SC'}
section{width:210mm;padding:14mm 17mm 9mm;break-before:page}header{border-bottom:1pt solid #0e7167;padding-bottom:3mm;color:#00685f;font-weight:700;font-size:10.5pt}
span{float:right}h1{font-size:23pt;letter-spacing:-.3pt;margin:5mm 0 0}h2{font-size:14pt;color:#00685f;margin:5mm 0 2mm}p{margin:1mm 0 3mm}
small{font-size:9.3pt;color:#48676b}table{border-collapse:collapse;width:100%;font-size:10.5pt}th,td{padding:1.8mm 2mm;border-bottom:1px solid #c1d1cf;text-align:left}th{background:#e1eeeb}
aside{border-left:3px solid #cc8724;background:#fff5df;padding:2.7mm 4mm;margin:4mm 0}
svg{display:block;width:100%}figure{margin:4mm auto 1mm;width:147mm}figcaption{text-align:center}
.grid{display:flex;gap:8mm;margin-top:5mm;align-items:center}.grid>div{flex:1}.grid svg{width:66.04mm;height:40.64mm}
img{display:block;width:113mm;margin:1.5mm auto}b{color:#085951}
section:last-of-type td{padding:1mm 2mm}section:last-of-type h2{margin-top:3mm}</style>
<section>
<header>异常复测漏项助手　 /　 硬件 R1 <span>01　装配与测点</span></header>
<h1>双通道无源电阻对照板</h1>
<p>两条测量路径相互独立。每次只插入一个模拟件，使用同一台万用表的电阻档。</p>
<figure>BOARD<figcaption><small>依据 Gerber 顶层铜、丝印及钻孔绘制　·　颜色示意，非实物照片</small></figcaption></figure>
<table><tr><th>通道</th><th>表笔位置</th><th>样件母座</th><th>旁路跳线</th><th>串联电阻</th></tr>
<tr><td>A　上排</td><td>A1 与 A2</td><td>J1</td><td>JP1</td><td>R1　100 Ω</td></tr>
<tr><td>B　下排</td><td>B1 与 B2</td><td>J2</td><td>JP2</td><td>R2　100 Ω</td></tr></table>
<h2>装配顺序</h2>
<p>先装两只 100 Ω 电阻，再装 2.54 mm 双针母座 J 和公针 JP。JP 短接时旁路电阻，取下短路帽后串入 100 Ω。四个大圆环留给表笔，不装元件。</p>
<p>用独立双针插头做三件模拟件。参考件和正常待测件各 100 Ω，偏高待测件 200 Ω。做好绝缘与遮挡，由主持人保管编号对应表。</p>
<aside><b>不接外部电源。</b> 换件或动跳线前先移开表笔。空座时两端应开路。确认 A、B 间无意外导通后再插样件。不得连接产线或真实产品。</aside>
<small>66.04 × 40.64 mm　 /　 双层板，顶层走线　 /　 16 个金属化孔　 /　 尚未实测</small>
</section>
<section><header>异常复测漏项助手　 /　 硬件 R1 <span>02　台架验收 · 主持人保管</span></header>
<h1>先核基线，再做交叉对照</h1>
<p>两路均短接，先记录表笔短接值，再用同一参考件轮流确认 A、B 基线。每种状态独立插拔三次，保留原始读数。两种单异常初读重叠符合预期。正常与偏高分不清、带件开路或换路读数不稳才停测。</p>
<h2>已知正常的另一通道始终保持短接</h2>
<table><tr><th>注入状态</th><th>原路跳线</th><th>原测</th><th>① 同件换路</th><th>② 参考件回原路</th></tr>
<tr><td>正常基线</td><td>短接</td><td>100 Ω</td><td>100 Ω</td><td>100 Ω</td></tr>
<tr><td>路径偏差</td><td>断开</td><td>200 Ω</td><td>100 Ω</td><td>200 Ω</td></tr>
<tr><td>样件偏差</td><td>短接</td><td>200 Ω</td><td>200 Ω</td><td>100 Ω</td></tr>
<tr><td>双偏差</td><td>断开</td><td>300 Ω</td><td>200 Ω</td><td>200 Ω</td></tr></table>
<small>表内全部为理论标称值。接触电阻、表笔、器件容差和仪表精度均会影响实测。</small>
<h2>对照时保持跳线位置不变</h2>
<p>① 正常、② 偏高，优先核查原路径。① 偏高、② 正常，优先核查样件。两项同向则未隔离。缺一项只补该项，身份不明先追问。首答须引用原文。</p>
<p>主持人遮住电阻色环、跳线和答案。两组均看相同的仪表原数、单位、基线、判级和交班原文。每人用两种工具都做 A、B 题，题目不重复。</p>
<div class=grid><div><b>打样前核对插头和孔距</b><p>右图按 1∶1 设置。打印选实际大小，先确认下方标尺长度。JP 孔 1.100 mm，J 孔 1.016 mm。按 FIT.md 筛选焊尾并试插，尚未放行。</p>
<div style="width:50mm;border-bottom:1pt solid #17373a;text-align:center">50 mm</div></div><div style="flex:0 0 66.04mm">BOARD</div></div>
<aside>进入纸卡对照前，交换 A/B 重复验收。所有试验数据单独记录，不能用本页标称值代填。</aside></section>
<section><header>异常复测漏项助手　 /　 硬件 R1 <span>03　原理图与首件记录</span></header>
<h1>原理图与通道基线</h1>
<img src="data:image/png;base64,SCHIMAGE">
<center><small>嘉立创 EDA 专业版 4.1.128 导出的 P1 图页</small></center>
<h2>逐次记录原始阻值（Ω）</h2>
<p>日期 __________　 板号 __________　 仪表及档位 _______________<br>短接表笔 __________ Ω　 参考件编号 __________　 记录人 ________</p>
<table><tr><th>原路</th><th>状态</th><th>第 1 次</th><th>第 2 次</th><th>第 3 次</th><th>异常或备注</th></tr>
ROWS</table>
<p><small>本表仅记录首件验收。每次换件和换路另按 validation/readings.csv 逐笔留存。<br>评分表另见 validation/scores.csv。本页不包含实测值。</small></p></section>"""
html=html.replace('BOARD',board).replace('SCHIMAGE',sch).replace('ROWS',''.join(f'<tr><td>{c}</td><td>{x}</td><td></td><td></td><td></td><td></td></tr>' for c in 'AB' for x in ['参考件基线','正常件基线','路径偏差','样件偏差','双偏差']))
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium')
    page=browser.new_page(offline=True)
    page.set_content(html)
    page.pdf(path='R1-guide.pdf',prefer_css_page_size=True,print_background=True)
    browser.close()
