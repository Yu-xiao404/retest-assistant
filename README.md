# 异常复测漏项助手｜低压双通道对照板

#嘉立创EDA AI生态热身赛

## 为什么想做这个工具

我在武汉一家半导体制造公司做工艺相关工作，平时经常接触交接和测量记录。工作中我发现一个小问题：交班记录里没有读数，并不一定意味着这项测量没做。遇到异常时，技术员往往要在几份记录里反复核对，有时还会把已经做完的测量再安排一遍。

于是我尝试把 AI 和嘉立创 EDA 结合起来，做了这个小工具。嘉立创 EDA 用于设计低压双通道对照板、导出测点资料；AI 负责从交班记录中提取信息，再结合这些资料核对测点和通道，区分“确实没做”“做了但缺读数”和“还无法确认”。这样，技术员就能更直观地知道该补哪项测量、该向同事确认什么，最后由自己核对和决定下一步。

这是根据我工作中的一般性观察设计的独立演示项目，**不涉及实际公司、设备、工艺参数或生产数据**。所有交班案例均为虚构。

## 它可以做什么

- OpenAI Agent 读取交班原文，抽取带原话支持的事实；程序独立检查编号、通道、字段及来源。
- 技术员在本地网页逐项核对。确实漏项才提示复测，不确定时追问，已齐时停止追加。
- 从嘉立创 EDA R1 设计导出资料核对测点。错版、缺点、矛盾时不给测点、不放行。
- 小票只是待签认记录，不替代人工签字，也不判断根因。

## 演示视频

[下载/观看 76 秒高清评审实录（MP4）](https://github.com/Yu-xiao404/retest-assistant/releases/download/r1.2/retest-r1-review.mp4) · [发布页](https://github.com/Yu-xiao404/retest-assistant/releases/tag/r1.2)

片中展示 R1 封存首答回放、独立看板核对，以及明确标注版本的历史异常处理片段；并非 R1.2 的实时模型运行或实物测试。配乐和科技视觉由 AI 生成，实操证据来自已保留的原始演练。

## 安装、运行、验收

需要 Node.js 20+、Python 3.10+ 和 Chrome/Edge。离线回放无需模型密钥或 npm/pip 安装；新交班的真实抽取需要已授权的 OpenAI Codex/Agent 宿主。

```powershell
git clone https://github.com/Yu-xiao404/retest-assistant.git
cd retest-assistant/R1.2
node -v
python --version
python -X utf8 verify.py
node mobile/open-result.cjs cases/K7-42/pending.json 3013
```

打开 http://127.0.0.1:3013/ ，按[详细操作说明](R1.2/README.md)完成五项人工核对。运行其他案例前先 Ctrl+C 停止本地服务，再换案例。**不接入仪表、MES、在线 EDA 或生产系统。**

| 可运行案例 | 启动命令（在 R1.2 内） | 预期结果 |
|---|---|---|
| 确实漏项 | `node mobile/open-result.cjs cases/K7-42/pending.json 3013` | 仅 C671 → A；P830 已测，补登读数 |
| 记录不清 | `node mobile/open-result.cjs cases/K7-18/pending.json 3013` | 追问 T492 是否已在 B 路测过，无动作、无测点 |
| 已完成 | `node mobile/open-result.cjs cases/K7-69/pending.json 3013` | 按详细说明核对当时资格后停止，不追加测量 |
| 另一通道 | `node mobile/open-result.cjs cases/N0/pending.json 3013` | 仅 A29 → B；Y74 不重派 |

完整[中文目标验收表](R1.2/目标验收表.md)与[真实宿主操作步骤](R1.2/README.md)。12 月 30 日在独立 Windows 复制目录重跑 `verify.py`：34 项自动测试全部通过；四个离线案例符合预期。测试不等同于真人体验或现场验证。

## 项目状态与限制

- 软件 R1.2，板版 R1。[原始 EDA 工程](R1.2/hardware/r1/Retest-AB-R1)与[板图说明](R1.2/hardware/r1/README.md)可离线核对。
- 三条新案例为此前真实 Codex 首答封存回放，N0 为此前宿主首答回放；不能再算新盲测。新真实抽取步骤见使用说明。
- 已完成软件流程验证；未打样、未通电、未接入产线、未做真实用户效率实验。不声称能替代生产签认、判根因或普遍提高准确率。
- 早期历史保留真实时间和开发过程。为公开参赛材料保护个人隐私，原始历史仅在独立公开副本中匿名化作者/提交者邮箱；因此提交哈希有变化。原始私有仓及真实时间线未动，R1.2 的本地增量由本次提交正式纳入。没有补造倒签提交。
