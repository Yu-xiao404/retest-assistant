# 异常复测漏项助手 · v0.4

依据[接手卡](https://docs.google.com/document/d/1XvdOGF9JgYHySxKdkbF0nvo_jE5KTKSEFoprph6wckg/edit)和[四位 Astra 的复核报告](https://docs.google.com/document/d/1-9G9Q6u63baJi5HCJOsdZyBpVHyOB1XfNh13fRvUV6k/edit)在原仓库上修订。只用于无源模拟件与虚构交班，不接产线，不判根因或放行。

**未下单，未放行。** [R1 工程与装配手册](hardware/r1/README.md)保留原电路和布线，仅 JP1、JP2 的四个孔改到 1.100 mm。原理图与 PCB 已在嘉立创专业版重查，制造文件已重导和回读。公针全公差不能保证装入，母座图纸未给焊尾厚度，详见[装配复核单](hardware/r1/FIT.md)。首次读到约 200 Ω 时，两种单偏差都可能成立，交叉复测提供区分证据。

## 操作与复现

1. 直接打开 index.html，选择虚构案例或粘贴一条交班记录，点“核对下一步”使用固定规则。前三句来自接手卡。若用模型，按[本地抽取说明](MODEL.md)启动服务并点模型按钮。两种入口共用判断规则。
2. 原件用 S 加数字，通道为 A 或 B，标签明确写正常或偏高。实物记录按 validation/readings.csv 逐笔保存，在页面登记本次两路经核准的实测区间，并在每个已测结果后附括号 Ω 原数。不得把理论区间当实测值。页面无默认基线，不跨会话存储。纯文字排练按明确的定性标签核对，无法检验未提供的读数。
3. 两项对照是同件换到已核正常的另一通道、已知正常参考件回原路。缺一项只提示补该项，均缺时先换路。已说同件换 B 正常而 B 的资格未明，只提示缺项和资格待核。两项同向、冲突、混单位、数字与分级矛盾、数字记录不全或资格不足均不分流。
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

## 证据和恢复

evidence/rules.txt、model.jsonl、schedule.txt 是软件验证，hardware/r1/checks 是工程证据。记录表只有表头，无实测、独立盲测或 AI 增益结论。历史进度见 PROGRESS.md。解压后执行 `git clone history.bundle retest-local` 可恢复原仓库。用 `git diff v0.3 v0.4` 比较修订。[v0.3 原包](https://drive.google.com/file/d/1CJ8U1CVYINqz4FoQzIg_dXYxhgCHkU7z/view)的 SHA-256 为 `608cb6e53113f9f7502533c4fd1b74507db9f50ce067374e5d2fd05e16d61bd7`。
