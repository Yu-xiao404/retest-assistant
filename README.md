# 异常复测漏项助手｜低压双通道对照板 R1

#嘉立创EDA AI生态热身赛

**已测不再派；确实没测才补；只写了计划就追问。** 本项目不是第二个通用聊天机器人，更不负责判断坏件或批准生产。它给工程交班补上一件小事：两种交叉复测都检查过了吗？谁、在哪一路、根据哪句原话？

**正式路线是 OpenAI Agent 宿主执行仓库内的工作流，不要求另买 API 或安装 Qwen。** 模型逐句理解新交班，调用本地入口交给人核对。规则独立从真实嘉立创 R1 工程的已导出资料查端子和测点。工程数据不是在线编辑器连接；不控制仪表、不签认、不放行。仅虚构练习，不输入工厂或个人资料。

## 评委如何复现

需要 Node.js 20+、Python 3.10+、一款已获授权且能读项目、写草稿、执行本地命令的 OpenAI Agent 宿主。直接运行 Node 代码不会凭空出现模型。普通聊天里贴一段答案也不算项目集成。

1. 在新目录解压；要核对历史，可用 `git clone HISTORY-PRIVATE.bundle retest-host && cd retest-host`。运行 `node gate/preflight.cjs check` 和 `python -B jarvis_first/workbench/lookup.py prepare`，确保只有虚构 R1 输入。不要把这一私有交接包当成公开仓库。
2. 在 AI 宿主中**打开这个项目目录**。给它一份自己临时新编的 `{"id":"NEW-...","text":"交班全文"}` 文件，或先用 `judge/host-demo/item.json` 熟悉操作。将下句交给宿主即可，不必人工复制字段：
   > 使用本仓库的 retest-review Skill，自行读取这个虚构 item.json，保留首次抽取的 facts.json，用实际 host.cjs 命令生成 pending.json 并报告输出。只据原文，不看封存记录，不代替我勾选核对，不出签认票。
3. 宿主运行 `node jarvis_first/workbench/host.cjs draft --input item.json --facts facts.json --out pending.json`。如果证据矛盾或不足，保留拒绝，不拿手填修出“模型通过”。如果返回 pending-review，仍然无票、无点、无签字。
4. 在相同工程内运行 `node mobile/host-review.cjs pending.json 3012`，在同机浏览器打开 `http://127.0.0.1:3012/`。操作人从第 1 项核对到第 5 项，原文不符可撤销，计划不是“未做”。真正有据的唯一补项才查 R1，分别显示“生成小票”和“发起下载”。小票仍为待签练习记录，不是生产指令。无需另开 HTTP 模型服务。启动本地网页不等于手机可从公网访问。

## 为什么需要真实的板图

一块 66.04 × 40.64 mm 无源双通道板，路径或样件单一偏差均可产生理论 200 Ω；读数相同不能定根因。我们在 R1 真实原理图/PCB 导出上交叉取样件端子和测点。A：J1.1、J1.2 / A1、A2；B：J2.1、J2.2 / B1、B2。不是从模型回答中抄点位。R1 缺 B2、错版、来源冲突则拒给点。**板未采购、未焊接、未实测**。

## 哪些可以、哪些不可以宣称

见[目标验收表](目标验收表.md)。在工具能读写文件的真实 Dot/OpenAI 子代理中运行过；该结果不是原生独立 Codex CLI 的运行证明，不是独立 API 厂商认证。原先 HTTP 模型适配器及 Qwen 偏差样例保留为对照，**不作为宿主主线的前置条件**。首次抽取、人工复核、程序模拟、真实用户体验和实物五项不混分；用户可用性或提效不能由软件测试数推导。

正式提交前：取得第三方同宿主复现、录制最终实际工作流视频、完成公开历史/许可与隐私审计并经本人授权发布。已有回放、旧视频、旧单人体验只能证明各自当时的范围。

- [新人/新 Agent 的 6 条启动规则](AGENTS.md) · [阶段门禁与显式负例](gate/README.md)
- [宿主 Skill](.agents/skills/retest-review/SKILL.md) · 历史 Qwen 首答 [原样封存](judge/evidence/qwen-archived/原始首答与对照.md)
- [官方赛事主页](https://oshwhub.com/activities/ai-hardware-tool-ecosystem) · [官方 FAQ](https://oshwhub.com/article/article_lmhssouw)：Agent 赛道须接入模型，不限模型厂商；能跨厂商保持效果是另一个待验证项。此处不声称主办方已认可本作。

### 打开宿主结果（待核与拒绝共用）
从仓库根目录运行 `node mobile/open-result.cjs <pending.json> [同目录的operator-note.txt] [端口]`，默认打开本机服务 3013。待核件仍需逐项人工确认；编号不明等拒绝件只显示交班原文、已留存的具体问句和逐字匹配的候选引句，不能签认、取点、出小票。若没有保留追问，不会编造；宿主原问不是独立核验结论。命令行是本地工具，不是手机公网网址。
