# Retest AB · R1 设计验证版

先看 [中文手册](R1-guide.pdf)。保留整个 Retest-AB-R1 文件夹，用嘉立创 EDA 专业版打开其中的 Retest-AB-R1.eprj3。P1 是原理图，PCB1 是双通道板。建议在副本上打开，客户端可能更新元数据。不要送旧版 Retest-TP-Pilot 打样。

![从制造层绘制的顶面](board.svg)

## 为什么两条路径都用 100 Ω

测量 A1–A2 时，J1 接入一个两端模拟件，JP1 并联在 R1 两端，B 路同理且无共地。两路不接电源，万用表电阻档提供测试电流。短接 JP 旁路 100 Ω，移除短路帽后串入 100 Ω。100 Ω 正常件叠加路径偏差与 200 Ω 偏高件走正常路径的标称值都为 200 Ω。若使用两种相近但不同的读数，参与者可能记住数值直接猜题。

使用 ±1% 电阻，仅考虑元件容差，100 Ω 基线为 99–101 Ω，两种单偏差均为 198–202 Ω，双偏差为 297–303 Ω。接触电阻、表笔及仪表误差另计。这些是理论区间。判级依据要通过实物基线复核，助手不自动套用区间。两项都偏高或都正常时保留未隔离。缺记录、编号不清、不稳定等另设文字题。

## 下单前的核对项

- Gerber-R1.zip 为本轮嘉立创原始制造导出，矩形板 66.04 × 40.64 mm，双层、顶层走线 0.508 mm。板厚 1.6 mm、1 oz 铜为建议报价条件，需与工厂确认。未下单，无制造商 DFM 或实物合格结论。
- BOM.csv 是手工装配规格表，未绑定供应商料号。JP 公针的方针边长 0.64 mm 时对角约 0.905 mm，和 1.016 mm 公称成品孔相差约 0.111 mm。优先选焊尾比插合端细的公针。对照实际焊尾最大对角、母座焊脚、板厂成品孔负公差和装配余量，核对后再生产。两孔间距均 2.54 mm。若需改孔，须重新导出并验证。
- 电阻 0.9144 mm 孔，10.16 mm 跨距。样件插头需小板或绝缘固定，防止电阻引线在插拔中短接。A1、A2、B1、B2 是 PCB 自带测点，EDA 将其列为四个元件，不需要另购。
- JP 及其丝印会暴露条件。主持人应使用不透明挡片覆盖电阻和跳线，保留测点和母座，统一样件外观。由主持人保管真实数值，盲题给两组相同的判级和已有信息。首轮到板后先做手册第三页，再决定能否开始盲测。

## 复核证据

使用嘉立创 EDA 4.1.128.eafc08c8 离线模式。第一次原理图检查发现缺封装，加入四种工程内封装后通过。PCB 初检提示 Import Changes，已导入关联原理图变更并保存，关闭会话后重开验证。checks 目录保存最后回读的两份网表、DRC、格式检查、测点及元件位置、文件 SHA-256。原理图 DRC 空数组表示未返回违规，PCB DRC 需同时满足 passed、违规数 0 和失败规则数 0。两份格式报告各有一条跨文档信息，已在工程清单中核对。

在本目录运行以下命令，使用 Python 3.10 或更新版本，无第三方包。第一条复核保存的证据、设计连通与文件一致性，第二条核查嘉立创本版 Gerber 的板框、铜层、阻焊、钻孔与走线并重画 board.svg。它只解析本工程实际使用的指令。PDF 可选用 Chromium、Playwright 和 Noto Sans CJK SC 运行 python guide.py 重建。

    python verify.py
    python gerber.py

### 嘉立创复查步骤

在已运行专业版的环境里用下列命令打开项目副本。此云端的专业版可执行文件在 /workspace/scratch/jlc/lceda-pro/lceda-pro。云端启动使用 --ozone-platform=headless --disable-gpu，调用子命令时把 --ozone-platform=headless 放在参数末尾。主进程退出后需重启，doctor 的 connected 与 versionMatch 均须为 true。

    lceda-pro doctor
    lceda-pro open --headless --path "/绝对路径/Retest-AB-R1/Retest-AB-R1.eprj3"
    lceda-pro invoke --session "<返回的会话 ID>" --code-file "/绝对路径/sch.js" --args '{}'
    lceda-pro invoke --session "<返回的会话 ID>" --code-file "/绝对路径/inspect.js" --args '{"gerber":true}'
    lceda-pro session close --session "<返回的会话 ID>"

检查返回值内的 drc、parts 与 netlist。生成文件时将 value.zip 的 Base64 内容解码为 ZIP。sheet.js 可独立回读原理图 PNG。格式检查用 lceda-pro format validate --file 加对应文档的绝对路径，检查内层 value.ok。

### 生成链

1. 嘉立创 CLI 创建同名空工程。在空 PCB1 会话通过 invoke 执行 pcb.js，参数为 {"write":true}。该脚本只用于空板。layout.raw 留存首次生成的平铺焊盘、板框、铜线和丝印。最终板上这些焊盘已归入元件，不能再执行平铺写入。
2. python assemble.py 新目录名 会读取 layout.raw，调用 schematic.py 产生自定义符号、引脚和导线，按原坐标建立内嵌封装与 PAD_NET，生成同步前的两份源文档。仅在关闭的工程副本中替换对应源文件。保持 .eprj3 中的板与图页 UUID 一致。不要把不同工程的源文件混用。
3. 对副本执行 inspect.js，参数 {"sync":true}，会应用原理图变更并保存。重新打开，按上述步骤执行只读检查。同步前文件与最终文件存在元件属性差异，交付以 Retest-AB-R1 内的已同步版本为准。
