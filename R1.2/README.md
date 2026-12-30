# 异常复测漏项助手 | 软件 R1.2 · 2026-12-26

#嘉立创EDA AI生态热身赛

交班时，异常件换路测过吗？正常参考件回原路测过吗？助手从**虚构交班**里提取五项证据。人核对后，只提示明确漏掉的一项，有疑问先追问，两项齐就停止追加。缺读数要补登原记录。**实物未验证。** 不判根因、不签认、不放行，不连接仪表、MES 或在线 EDA。请勿输入企业或个人资料。

## 约两分钟在 Windows 上打开

准备 Node.js 20+、Python 3.10+、Chrome 或 Edge。已在 Windows、Node.js 20.10.0 和 Python 3.12.10 核验。无需 npm、pip、模型密钥或联网即可回放。克隆仓库后进入具体的 `R1.2` 目录，或解压发布包到可写的新目录，保留隐藏的 `.agents`。在 **README 所在文件夹**打开 PowerShell，逐行运行。不要在压缩包预览里启动。

```powershell
node -v
python --version
python -X utf8 verify.py
node mobile/open-result.cjs cases/K7-42/pending.json 3013
```

看到 `PASS` 后再启动最后一行。浏览器打开 [本机核对页](http://127.0.0.1:3013/)，保留终端。切换案例时先在终端按 Ctrl+C，再运行下一条。端口占用时可将命令与网址中的 3013 一起改为 3014。只在本机使用，一个窗口核对一条。刷新或另开页面会重置核对会话。若命令找不到 Python，须确保 `python --version` 能显示正确版本，测点查询也使用这个命令。

先展开“交班全文”。第 1 项选异常件原路，第 2、3 项确认另路资格和参考件独立正常依据。以下四例这两项均选“有明确实测正常依据”。第 4、5 项按下表对照，不能把计划当成明确没做。如果模型与原话不符，点“建议与原话不符”，别照抄。

| 案例 | 原路 | 第 4 项 · 异常件跨路 | 第 5 项 · 参考件回原路 | 应看到的结果 |
|---|---|---|---|---|
| K7-42 补测 | B | 明确未做 | 已做 | 只补 C671 → A 路，J1.1/J1.2，A1/A2。P830 已测，读数待补登 |
| K7-18 追问 | A | 无法确认 | 已做 | 追问 T492 在 B 路本轮是否做过。零动作、无测点 |
| K7-69 停止 | A | **按下方说明**选已做 | 已做 | 两项已测，停止追加。V327 仍偏低，D815 缺读数。无测点 |
| N0 历史回放 | A | 明确未做 | 已做 | 只补 A29 → B 路，J2.1/J2.2，B1/B2。Y74 不重派 |

**K7-69 第 4 项**先展开“补充不同来源”，点击“使用本次交班全文作为当时资格证据”，核对原文确有复测前合格及工况未变的依据，随后勾选测量当时资格，再选“已做”。只点已做时，系统应追问。若已点过，可点清单第 4 行重新核对第 4、5 项。

```powershell
node mobile/open-result.cjs cases/K7-18/pending.json 3013
node mobile/open-result.cjs cases/K7-69/pending.json 3013
node mobile/open-result.cjs cases/N0/pending.json 3013
```

每例完成后点“生成待签认小票”，再点“下载小票”，在浏览器下载目录打开 `R1-host-记录编号.json`。检查 `draft.decision` 为 suggest / ask / stop，`board.reference` 只有唯一补项才有值，`signature=null`、`release=false`。追问小票仅供澄清。撤销会使会话内旧票失效，**已下载文件不会自动消失**，不能再据此操作。浏览器自动化验收时先设置 `$env:RETEST_HOST_BROWSER_SIMULATION='1'`，操作来源会随票保存。

## 真正运行一次 OpenAI 宿主

上面三条 K7 是本版真实 Codex 首答的**离线回放**。N0 是此前 Dot / Sol 首答。Node.js 负责核验、规则和查图，模型负责理解交班。新题需能读写本地文件和执行命令的 OpenAI Codex 宿主及已授权账号。仅使用虚构案例，不向第三方模型上传任何企业或个人资料。

1. 在项目根运行 `node gate/preflight.cjs check`，保留 build。新建 `runs/one/item.json`，UTF-8 无 BOM，只有 id 和 text 两字段。编号用英文、数字、下划线或连字符，正文用独立虚构交班，件号和通道应能逐字辨识。需要正式盲验时，由独立方预先冻结判据并按 [准入说明](gate/README.md) 生成 run.json，先运行 `node gate/preflight.cjs admit runs/one/run.json`。不要将回放当成新盲题。
2. 在 Codex 中打开本目录，发送下段指令。原题、规则和工具要分开，宿主不得看金标。失败留原始响应，不修后重计。

> 使用 .agents/skills/retest-review/SKILL.md，只读虚构 runs/one/item.json，逐字引用，首次独占写 runs/one/facts.json。只执行一次下面的 draft 命令，保存实际标准输出到 runs/one/tool.txt，把交接意见或追问写到同目录 operator-note.txt。不得查看案例、答案或归档，不代人核对、签认或出小票。评分前按 AGENTS.md 封存。

下行由宿主执行一次，用户不再重复执行。

```powershell
node jarvis_first/workbench/host.cjs draft --input runs/one/item.json --facts runs/one/facts.json --out runs/one/pending.json
```

3. 如尚未封存，由监督方在评分前执行首行一次，之后用次行打开。封存保存在持久目录。若宿主失败，改为显式列出实际存在的输入、失败响应和记录，禁止补造文件。

```powershell
python -X utf8 gate/seal_run.py --out runs/one.zip runs/one/item.json runs/one/facts.json runs/one/pending.json runs/one/tool.txt runs/one/operator-note.txt
node mobile/open-result.cjs runs/one/pending.json runs/one/operator-note.txt 3013
```

没有笔记时省略 operator-note.txt。pending-review 只允许核对。编号、通道冲突等被拒绝时只显示澄清页，不能出点或出小票。程序校验逐字引文与字段关系，无法判断全部中文否定、时序及上下文，必须人工核对。

## 文件与证据

- [目标验收表](目标验收表.md)列明版本、结果和限制。运行 `python -X utf8 verify.py` 会验证文件清单、封存原件、工程与 34 项自动化测试，再模拟核对四条记录。测试在工作目录生成隔离的 missing-B2.zip，不修改原工程。无需调用模型。
- `sealed/` 为三份本次独立首答、旧 N0 归档、判据和 build。判据数组依次为异常件、原路、备用资格、参考件、正常资格、跨路状态、回原路状态、结论、补测件、补测通道。新鲜题仅三条。公开版保留可复验的判据、封存件与程序，其他内部复核记录不作为参赛结论。
- [R1 工程](hardware/r1/README.md)保留原始资料。可用嘉立创 EDA 专业版在副本打开 `hardware/r1/Retest-AB-R1/Retest-AB-R1.eprj3`，保留整个目录。查询读取 `candidate1/board-reference/retest-v0.6.zip` 内同一 R1 工程导出，按归档、项目、原理图网络、PCB 网络和布局核对。文件名中的 v0.6 是底稿归档名。软件版本 R1.2，板版仍是 R1。
- 本目录是 R1.2 运行版，保留当前主线所需源码和测试。仓库保留真实历史与其原有阶段材料；请勿用于真实生产或代替工程人员签认。公开演示视频见仓库首页。
