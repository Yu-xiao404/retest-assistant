# 最小左移门禁｜先对目标，后谈模型

从仓库根目录执行 `node gate/preflight.cjs check` 与 `node --test gate/preflight.test.cjs`。check 核对**本项目**身份/目标、host 入口、原规则和 R1 归档 SHA，生成当前 build 摘要；不要求 Qwen 权重、外部API密钥或实际仪表。单元自测使用自造假文件，测试门禁本身，绝不是实际宿主的推理证据。

## 单次真实宿主，确定后再扩

主路径是 OpenAI 原生宿主（ChatGPT/Codex/Work/Dot 所实际运行的 AI）。开发时用了何种模型，不等于作品实际由其运行；外部 API 自报 ID 不等于 OpenAI 原生宿主。每次先选一条独立未见虚构记录，只尝试一次；宿主产出事实，交给 `node jarvis_first/workbench/host.cjs draft --input <item.json> --facts <facts.json> --out <pending.json>` 得未核候选；拒绝亦保留原响应和失败理由。各记录都保留真实运行环境、观察来源和摘要。复核原文由独立方进行；软件只检查记录一致性，**不证明宿主、真人、实物或首次独立性**。事实和试验数据不含私有现场资料。

门禁 manifest 的字段（所有路径相对于该 JSON 所在目录，先拷贝本次项目所需的最少证据；不要链接到外部私有文件）：

```json
{
  "project": "retest-ab-r1",
  "goal": "find-missing-cross-retest",
  "build": "<check的build>",
  "lane": "openai-native-host",
  "host": {
    "provider": "OpenAI",
    "product": "Codex",
    "model": "<实际标签，未知则not-reported>",
    "context": "<稳定本次宿主配置/会话标签，非私人对话内容>",
    "runtime": "native-host"
  },
  "release": false,
  "signature": null,
  "phase": "single",
  "input": {"file":"input.json","sha256":"<原始文件SHA256>"},
  "attempt": 1,
  "fresh": true,
  "independent": true
}
```

`node gate/preflight.cjs admit <run.json>`：退出 0 才开始这一次；exit 2 为 BLOCK。不要先运行再补写放行记录。

结束封存 `first.json`：保留同一 project/goal/build/lane/host/release/signature，增加 `attempt:1, fresh:true, independent:true, outcome:"pass"或"fail", observation:"可独立核查但不泄露隐私的原宿主记录位置", caseId, textSha256(原item.text UTF-8), artifacts:{input:{file,sha256},raw:{file,sha256},facts:{file,sha256}}`。pass 的 raw 是实际宿主待核草稿，需与原 item 字段相同且无点位/签认；fail 的 raw 为原始失败，填写 failureReason。不要修改或覆盖原文件。**仅获得待核草稿并不等于首题语义准确**；outcome 仍需独立人员按原文判定。

若扩大，用相同 manifest 的 project/goal/build/lane/host/release/signature，替换 `phase:"expand", first:{file:"first.json",sha256:"..."}, nextInputs:[{file:"new1.json",sha256:"..."}]`。新题必须不同编号与正文摘要；不同宿主、版本、模型/会话或已有题不可合并。明确失败只能用 `phase:"diagnostic", first:{...}, diagnosis:"具体问题"` 做定向诊断，修后以新版本重新一条首测，不能洗掉旧分或在失败后盲刷。门禁按文件摘要查验，不可能单独确认身份、未见性与真实运行，仍需观察证据；零凭据/root路径不公开。

## 分开记账

| lane | 能证明什么 | 不证明什么 |
|---|---|---|
| openai-native-host | 实际宿主的当次输出和候选；由独立观察确认 | 自动派测、底层身份密码学证明 |
| development-tool | AI参与开发、代码结果 | 作品在该模型真实运行 |
| external-api | 有真实HTTP记录的提供方自报模型 | 原生OpenAI宿主；不可从接口名字推断底层 |
| local-qwen | 单次本地实际权重/配置结果 | 主宿主能力；Qwen失败不阻断宿主 |
| protocol-mock | 协议与规则/映射行为 | 大模型推理 |
| manual-simulated / ui-automation | 人填流程模拟/程序化操作 | 真人签认、实际新人效果或提效 |
| human-study | 真实参与者可用性（需经授权记录） | 不同难度/同人不同题直接比较提效 |
| physical-measurement | 原始读数和来料/装配及当次验证 | EDA/理论描述自动变成实物证据 |

非主路径开发允许 `phase:"development"`，报告分列；绝不能解锁主路径。模拟人工核对输出 signature=null、release=false，不能写成真人签字。无实物/正式人测不改已有否定事实。禁止公开未授权的私有证据。历史分数不可改。
