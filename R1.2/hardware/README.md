# 低压双通道对照板 · 工程入口

当前版本见 [R1 双通道板](r1/README.md)。下文保留早期定义和工具链试验记录。

当前为功能定义，未确定供电、器件、数值、接口、封装和坐标。本文不作为接线或生产图。

## 测点布局约束

- A、B 两路均可作为原通道。两路使用相同的模拟件接口，能把同一个待测件从一路移到另一路，也能将独立参考件放回原通道。每次只测一路。
- 为两路各预留一对仪表接触位置，逻辑名 A1/A2、B1/B2。保持探测顺序一致，丝印靠近接触位置，留出实际表笔与插拔空间。未确定电路前不预设共地。
- 制题者能独立改变原路径和模拟件状态，避免开关位置或丝印泄题。正常对照通道需独立核验，不能仅凭通道名推定正常。
- 拟由 CLI 根据工程内实际网络、器件与板框对称更新两组测点。先读取现有对象，按已确认位号定位，缺失或重名即停止。保存变更前后位置与差异，重跑核对不重复创建。由设计者复查实际净距、丝印和表笔可达性。

## 第一项检查

在安装了[嘉立创 EDA 专业版桌面端](https://lceda.cn/page/download)的电脑运行官方 [FAQ 第 09 条](https://oshwhub.com/article/article_lmhssouw) 推荐的命令。

    lceda-pro doctor

确认连接成功，记录系统、版本和脱敏输出。再运行 lceda-pro --help 核对该版本的工程及布局命令。网页版不能替代此检查。不要提交登录信息、缓存或令牌。

## 放行至打样前的证据

1. 存入实际 .eprj3，在专业版关闭重开，复核网络和器件。保留 CLI 执行记录、前后测点表与布局截图。
2. 按选定工艺检查 DRC，未解决的错误阻止导出。归档报告和审查记录。检查制造包的铜层、阻焊、丝印、板框与钻孔对齐，核对 BOM、接口、板厚和数量。下单前另行确认费用和收货信息。
3. 到板后先验证每通道基线、路径偏差、样件偏差、双偏差，交换 A/B。每个状态至少三次独立复测，记录每一笔。基线和异常范围重叠或不稳定时先停测，不按绝对读数反推类别。以上均未执行。

## 2026-12-22 · 云端测点试验工程

本次在 Linux x64 使用嘉立创专业版 4.1.128.eafc08c8。官网下载后校验 ZIP，直接运行解压目录下的原版可执行文件。未安装到系统目录。CLI 报告 OFFLINE。工程由空会话调用 eda.dmt_Project.createProject 创建，采用默认 PCB1。保留整个 Retest-TP-Pilot 文件夹，打开同名 .eprj3，在 PCB1 中查看。

A1、A2 和 B1、B2 为四个顶层圆焊盘，直径 100 mil，中心间距 400 mil，位置见 pilot.js。这些数值仅用于验证 API 与保存，不是正式选型。没有接线、网络、实物器件或定稿板框。不得送厂。

### 重开验收

在硬件目录执行以下 Bash 命令。先在云端启动编辑器，若已有同版本编辑器可直接检查连接。本机图形桌面可直接使用安装好的 lceda-pro，省略 ozone 参数。每次开新会话后都使用其实际返回的 sessionId。

```bash
bin=/workspace/scratch/jlc/lceda-pro/lceda-pro
"$bin" --ozone-platform=headless --disable-gpu
cli() { "$bin" "$@" --ozone-platform=headless; }
cli doctor
project=$(realpath Retest-TP-Pilot/Retest-TP-Pilot.eprj3)
cli open --headless --path "$project"
read -r -p 'sessionId > ' sid
cli invoke --session "$sid" --code-file "$(realpath pilot.js)"
cli format validate --file "$(realpath Retest-TP-Pilot/pcb/PCB1.epcb2)"
cli session close --session "$sid"
```

确认 connected 和 versionMatch 均为 true。冷启动或关闭所有窗口后若断开，重新启动编辑器。若工程树仍未就绪，等加载完成后重试只读检查。首次试验使用带 .. 的路径时产生了嵌套目录，已将原版生成的 PCB 文件移回 pcb/，最后用规范绝对路径重开。

pilot.js 默认只读。仅在同名、单 PCB1 的空白试验副本上，给 invoke 追加 `--args '{"write":true}'` 可生成测点。保存后先确认磁盘文件已出现 4 条 PAD 再关会话。若该版本生成的源文件缺少偏好来源与三项显示字段，关闭试验工程后在 hardware 目录运行 `python normalize.py`，再做格式检查和只读重开。脚本只补这四个缺省值，不更改布局。请勿将试验脚本对准正式板。

### 证据

evidence/pilot/ 中 doctor.json 为正常连接，write.json 为首次生成，read2.json 为首次重开，validate.json 为原始格式问题，valid.json 为修正后检查，final-read.json 为修正后重开。核对 value 内层结果。单文件检查有一项跨文档引用提示，META.board 已在工程 profile.boards 中核对。PCB 源文件格式校验不涵盖电气与制造 DRC。
