# 异常复测漏项助手 · v0.6 / PCB R1

基于 v0.5 提交 bb907af，按 [Astra 整改卡](https://docs.google.com/document/d/17r0gzwELl75Gf5mN8zvFaoiDocZKIsNOOl4qunhpHrU/edit) 修订交班输入和证据提取。仅用于无源模拟件与虚构交班，禁止接入产线。硬件目录和 board.py 保持原样。

**先看 [真实模型启动和复现方法](MODEL.md)。** 端口 8765 的模型按钮会向本机 Qwen 发送完整交班。页面保留引文、模型原话和最终动作。验收记录见 [真实模型旧题回归](evidence/v06-model.jsonl)、[数字与冲突检查](evidence/v06-numeric.jsonl)、[规则检查](evidence/v06-checks.txt) 和 [R1 页面检查](evidence/v06-ui.txt)。

本轮旧六题已用于开发，判分标准已知。尚待 Dot 独立出题，未验证新题通过率、实物表现或 AI 增益。暂不放行。

## 仅用规则验证 R1 接线

解压后进入 retest 目录，用 Python 3.10+ 运行 `python -B extract.py`。浏览器打开 <http://127.0.0.1:8764/>，确认练习板版 R1，点「案例 01」或输入下面原句并点「核对下一步」。Ctrl+C 停止服务。无需安装模型或联网。双击 HTML 可练习文字规则，读不到工程时不给点。

> S01 在 A 通道偏高。已知正常参考件在 A 通道也偏高。S01 还没拿去已核正常的 B 通道测。

本轮 Chromium 页面实际输出节选

    请补测 S01 → 已核正常的 B 通道。
    S01 接 J2.1 / J2.2，电阻档测 B1–B2（无源练习板）。
    工程依据 · Retest-AB-R1 · hardware/r1/checks/ · 离线导出
    pcb-net.json #2df97c883ade · sch-net.json #0144bc49eb3d · placement.json #c6c840aa5183
    B_IN  B1.1 · R2.1 · JP2.1
    B_MID  R2.2 · JP2.2 · J2.1
    B_OUT  J2.2 · B2.1

同一句，测试副本 PCB 网表删除 B2 后的实际输出

    待核对照为 S01 → B 通道。
    点位未知。原理图与 PCB 元件或引脚网络不一致。暂停接线，先核对工程。

## R1 规则入口的验收记录

| 检查 | 页面结果或计数 | 结论 |
|---|---|---|
| 接手卡 ① 参考件已回 A，S01 明说未换 B | 只补 S01 → B，见上 | 通过 |
| ② 两项对照都偏高 | 两项对照已齐，结果均为偏高。仍未隔离，停止复测，保留两笔记录，不判单一原因。 | 通过 |
| ③ 换件重测了，还是偏高。 | 未隔离。先问换的是哪件、在哪条通道测的？请核对原件编号、原通道及结果。 | 通过 |
| S01 已换已核正常的 B，缺参考件回 A | 只提示已知正常参考件，J1.1 / J1.2，A1–A2 | 通过 |
| 换路资格未知 | 先核对资格和是否已测，不给点 | 通过 |
| 同句换板版输入、改工程名、删 B2、B1 错网、改导出格式、断开读取 | 均无点位或端子指令，恢复原文件后重新给点 | 通过 |
| 原回归 | 104 项规则、200 个模拟编号 × 2 轮、12 张题卡、5 个示例与清空 | 通过 |
| R1 复核 | 10 元件、16 引脚、6 网络、16 孔、14 段线，检查保存的 DRC 与制造文件 | 通过 |
| 新题独立筛查、板测、纸卡对比 | 尚无记录 | 未验证 |

[13 项页面原始记录](evidence/v06-ui.txt) · [原回归输出](evidence/v05-regression.txt) · [完整映射和 SHA-256](evidence/r1-map.json) · [接手卡](https://docs.google.com/document/d/1XvdOGF9JgYHySxKdkbF0nvo_jE5KTKSEFoprph6wckg/edit)

停止本机服务后执行下列命令。第二条需要 Python Playwright 和 /usr/bin/chromium。测试在 TEST-ONLY 临时目录复制原文件，对同一已打开页面逐次提交，改动只发生在副本中。日志含测试文件摘要。原回归命令见下节，其中会重建文件的命令请在副本运行。

    python -B board.py
    python -B validation/test_board.py

## 点位从哪里来

[原始工程和 CLI 步骤](hardware/r1/README.md)保留 sch.js 与 inspect.js。board.py 每次收到 /board.json 请求都从 hardware/r1 重新读取 Retest-AB-R1.eprj3、工程清单与源文件，按编号、位号、封装、引脚和网络交叉核对 checks/sch-net.json 与 pcb-net.json，再比对 placement.json。按 A/B 网络前缀归组，取 IN 和 OUT 上唯一的 PROBE，取 MID 和 OUT 上同一 SAMPLE 的两个引脚。下表来自导出，后缀 .1 表示引脚 1。

| 通道 | 样件端子 | 电阻档两端 | 依据 |
|---|---|---|---|
| A | J1.1、J1.2 | A1、A2 | A_MID / A_OUT，A_IN / A_OUT |
| B | J2.1、J2.2 | B1、B2 | B_MID / B_OUT，B_IN / B_OUT |

规则给出对象和通道，两种入口共用同一映射。页面只消费本次读取结果，不回退到留档 JSON。工程清单及导出摘要锁定至 62a3e33，任一关键文件缺失、矛盾或变化即整板拒绝给点，连纯格式变化也须重新复核。界面板版为练习输入，默认 R1，无法自动识别实物。仅支持此工程。模型只提取文字，规则逐句核对。网表无法证明 B 正常、谁做过测量或根因。第一题的 B 资格来自「已核正常的 B 通道」。未见记录时先核对，不能靠工程补写测量事实。

**原板状态（沿用 v0.4）**  [R1 工程与装配手册](hardware/r1/README.md)保留原电路和布线，仅 JP1、JP2 的四个孔改到 1.100 mm。原理图与 PCB 已在嘉立创专业版重查，制造文件已重导和回读。公针全公差不能保证装入，母座图纸未给焊尾厚度，详见[装配复核单](hardware/r1/FIT.md)。首次读到约 200 Ω 时，两种单偏差都可能成立，交叉复测提供区分证据。

## 操作与复现

1. 通过上述本机服务打开页面，选择虚构案例或粘贴一条交班记录，点“核对下一步”使用固定规则。前三句来自接手卡。若用模型，按[本地抽取说明](MODEL.md)启动服务并点模型按钮。两种入口共用判断规则。
2. 原件可用字母加数字的编号，通道为 A 或 B，标签明确写正常或偏高。实物记录按 validation/readings.csv 逐笔保存，在页面登记本次两路经核准的实测区间，并在每个已测结果后附括号 Ω 原数。不得把理论区间当实测值。页面无默认基线，不跨会话存储。纯文字排练按明确的定性标签核对，无法检验未提供的读数。
3. 两项对照是同件换到已核正常的另一通道、已知正常参考件回原路。缺一项只提示补该项，均未记录时先核对换路情况和资格。已说同件换 B 正常而 B 的资格未明，只提示缺项和资格待核。两项同向、冲突、混单位、数字与分级矛盾、数字记录不全或资格不足均不分流。
4. 执行以下检查。Node 24 和 Python 3.12 已验证，前四条只用标准库。最后一条需 Playwright、/usr/bin/chromium 与 Noto Sans CJK SC，会重建 PDF 和练习 CSV。嘉立创实时 DRC 和模型复跑方法见各自说明。

    node test.cjs
    python -B validation/test_schedule.py
    python hardware/r1/verify.py
    python hardware/r1/gerber.py
    python validation/build.py

## 盲测操作

**排练**　validation/cards.pdf、questions.csv、key.pdf 保留原 12 题，只换顺序。甲组按表、乙组交换工具。每种工具各 6 题，含 1 道未标通道题，其余五题按 A/B 分成 3/2 或 2/3。该组不能计入正式成绩。paper.pdf 为纸卡工具。

**正式**　由未参与开发的人按 [独立制题与排程说明](validation/README.md) 编写未见题并保管答案。每人两轮，每轮每种工具做 A 三题和 B 三题。每人只见每道题一次。两种工具可见相同原文、原始读数、单位、通道核验、判级和基线，只遮注入跳线、色环和答案。均计入录入与等待时间。实物测验前必须先过手册验收。

**评分**　validation/scores.csv 每人每题一行，readings.csv 每笔测量一行。空白表示未测。首答动作、对象正确且有原句依据才得分，缺项题不可提前按终态评分。无依据定性、错误分流或放行记误判 1，无效复测逐次计数。按人按轮配对比较，分母为当轮当工具已答题数，缺失单列，不完整配对不判增益。正确分流率不得降低，误判率不得上升，同一指标（首答中位秒数或每题平均无效复测次数）连续两轮下降才继续评估。未复现则保留纸卡。小样本不宣称显著。比较的是整个助手流程，无法单独归因于模型。

## 历史恢复

从 [v0.5 原包](https://drive.google.com/file/d/1bsYVKmYugw1VaxarUzUhwFNshLXnvb__/view) 的 history.bundle 连续开发，原包 SHA-256 为 `690f5d4b69c32e038be082aa85a1a14bb3cc4637d069370c4a24ad432a92ae8f`。解压 v0.6 后在 retest 目录执行以下命令。最后一条应无差异。历史进度见 PROGRESS.md。

    git clone history.bundle retest-local
    git -C retest-local log --oneline v0.5..v0.6
    git -C retest-local diff --exit-code bb907af v0.6 -- hardware board.py test.cjs validation/test_board.py
