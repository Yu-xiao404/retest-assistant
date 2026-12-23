# 异常复测漏项助手｜低压双通道对照板

#嘉立创EDA AI生态热身赛

> 参赛候选材料（尚未公开或提交）。只针对虚构交班和无源低压 R1 练习板；人工复核后的补测草案不是签字、放行指令或根因结论。禁止上传真实工厂数据。

## 实际解决什么问题

上班交接时，初测异常并不表明产品坏了，也不表明通道坏了。本助手把必要的两项交叉验证分开：

- 同一异常件 → 另一条已经核对正常的通道。
- 已知正常的参考件 → 原异常通道。

用文字还原两件、两路及相关原句，操作人确认身份、实际测量与资格后，规则才决定“补哪一项 / 问什么 / 已齐停止复测”。准备测、没有找到记录、明确没测不是同一回事；测过不等于测得正常。AI 建议与原话矛盾时应拒绝，并重新确认。软件不控制仪表，不判断批次放行，也不建议真人带电操作。

## 三分钟离线体验

环境：Node.js 20+、Python 3.10+、Git（查历史），本轮独立验证 Node 24.24.0/Python 3.12.16。无需另装应用库。克隆已授权的源码或在发布目录解压；请在独立工作目录运行。

```sh
python -B jarvis_first/workbench/lookup.py prepare
node mobile/server.cjs
```

打开 http://127.0.0.1:3000/live （新记录与真实模型入口）；未配置提供方时清楚显示不可实时运行，保留原 R1.1 预设练习 http://127.0.0.1:3000/（独立模式、历史语义不混入实时三态）。工作台的历史回放可另开 `node jarvis_first/workbench/server.cjs`，访问 http://127.0.0.1:18743/ai；提供历史真实模型回放、手填、旧版完整核对。历史回放不是本次实时模型调用。另跑对应端口测试前 Ctrl+C 停止服务。服务只在本机启动，勿将含付费密钥的实例放到公网或未验证的共享预览。

## 实时模型模式

评委用自己的获授权模型服务配置，使用服务端环境变量，不上传公司/个人信息，不将密钥写进浏览器、源码、录像、shell 历史。以下仅为 Linux shell 示例，endpoint 和 model ID 换成你实际授权的值；本地回环服务可以不填密钥。默认最多 3 次上游尝试、仅一请求在途；失败的真实请求也计入次数，预检拒绝不计。推荐首测只允许 1 次：

```sh
export RETEST_MODEL_LIVE_ACK=synthetic-only
export RETEST_MODEL_ENDPOINT='https://<your-provider>/v1/responses'
export RETEST_MODEL_ID='<supported-model-id>'
export RETEST_MODEL_API_STYLE=responses
export RETEST_MODEL_MAX_ATTEMPTS=1
read -rs RETEST_MODEL_API_KEY
export RETEST_MODEL_API_KEY
node mobile/server.cjs
```

使用 Chat Completions 提供方时，按其官方协议换成完整 `/v1/chat/completions` URL 及 `RETEST_MODEL_API_STYLE=chat`。本机 OpenAI-compatible 服务允许回环 http；外部必须遵守 adapter 的安全 URL 校验。不要将示例占位符直接发为网络请求。关闭服务后清空环境变量。健康接口 `GET /live/health` 只能证明配置状态、剩余次数，不能证明实际联网推理。

打开 `/live` → 输入一条新编完全虚构的交班 → 手动同意为合成测试数据 → 点击模型提取 → 按五项证据核对。请选择 A/B，不默认选择；实际已做、明确未做、无法确认三态；计划是证据而不是未做，建议不符可直接撤销。只有唯一明确补项且资格/身份与图纸均通过才出点；未签认小票生成与发起下载分别显示。若请求失败，页面没有代替真实推理的假回执。保存本次原文/回执和模型服务自报 ID、耗时、摘要、实际人工核对及小票，不泄露密钥；模型标识非独立身份认证。

**本次状态：** 已有真实可运行适配器和手机新入口。真实模型协议模拟/HTTP/规则/R1/小票链已复跑；当前云机没有该项目真实提供方配置，未发生新外部模型调用。历史真实模型记录可回放。本轮不能宣称陌生输入真实大模型推理已复现，也未获实际手机像素/真人验证。评委首次真实调用成功并留证仍是参赛闸门。

## 练习板与 EDA 关系

本次只支持冻结 Retest-AB-R1 工程和已导出校验材料。R1 是无源模拟件，理论四种状态 100/200/200/300 Ω；不冒充实测。规则需要单一明确补项、身份及复测时资格；从 R1 原理图与 PCB 的网络表、元件位置交叉核对后才显示工程参考：

| 练习通道 | 样件连接端子 | 电阻档参考点位 |
|---|---|---|
| A | J1.1 / J1.2 | A1 / A2 |
| B | J2.1 / J2.2 | B1 / B2 |

错版、缺点或源文件校验失败不显示点位，也不放行。R1 连接器最差公差尚待来料检查。板的机械装配与仪表读数尚未真实验证。

## 至少三个可运行案例

从仓库根目录在独立副本执行（停止原18743端口工作台）。全部为合成案例及无源 R1 静态参照；脚本不调用真实外部模型，不计为盲测的人/实物结果。

```sh
python -B jarvis_first/workbench/lookup.py prepare
node jarvis_first/workbench/http-test.cjs
node --test jarvis_first/workbench/model-adapter.test.cjs
node mobile/live-http-test.cjs
```

| 用例 | 复现位置 | 预期 |
|---|---|---|
| 唯一补样件 B-cross | http-test.cjs | 只建议换 B，R1 J2.1/J2.2、B1/B2；release=false |
| 两项对照齐 complete | http-test.cjs | stop，不再补测，不给点，不表示结果正常 |
| 通道资格变更 qualification-changed | http-test.cjs | ask，明确核对资格，不给点 |
| R1 错版或缺 B2 | http-test.cjs | 拒绝工程点位，release=false |
| 无授权、超时、假引文、跨路字段冲突 | model-adapter.test.cjs | 不形成可派测候选，不自动重试/回填演示 |
| 手机新输入至最终核对、小票 | mobile/live-http-test.cjs | 真实 localhost HTTP 与规则/R1；注入模拟模型回执；先复核才有唯一草案，不放行 |
| 手机撤销/未核齐/原文篡改 | mobile/live-http-test.cjs | 拒绝或 ask，无点位，无错误放行 |

本轮模型适配协议测试10/10；新手机端 HTTP 集成10/10（含模型模拟）。另由独立验收在冻结快照中跑手填10/10、人工构造证据矩阵10/10、3/3护栏，手机版端到端本机确定性协议桩8/8及4/4安全例。不要叠加为模型准确率。详细分类、已验/未验状态见 [验收表](目标验收表.md)。
## 证据边界

- 历史 v0.5、v0.6 两轮独立首测分别 0/6、0/6，不与开发回归拼分。v0.6 已知回归 6/6。
- 12 月 22 日后，改用“两件×两路”证据，较强模型早期新六题 6/6，另批难题首次 6/8；没记录/仅计划与明确未做曾错分。按原分保留，不以定向回归取代新题成绩。
- 12 月 23 日第一轮由一位真人完成三种体验，原通道默认值与“提交”和“核对完成”的错位暴露。不同题、固定顺序、包含反馈时间，不能作为工具间比较或提效。
- 本稿不宣称更快、更少漏测、准确率普适、实物已验，或工程件已打样。后续做同等难度的跨人测试以发现误判、漏项和重复安排；依现场规则处理真实异常。

## 历史、许可、提交范围

本次开发延续原 v0.6 提交，不补造提交日期。本地私有审计保留真实历史及旧分。正式仓库公开前确认 LICENSE、第三方素材和所有历史对象的私有数据，不可把只清最新版文件当作历史净化。正式视频、README、目标表均以同一冻结版本为准。

官方规则以[赛事页](https://oshwhub.com/activities/ai-hardware-tool-ecosystem)及[FAQ](https://oshwhub.com/article/article_lmhssouw)为准；[官方同步活动页](https://activity.jlc-bbs.com/activity-detail/26120400562)列出开源与演示等交付要求。

## 冷启动一次真实调用验收

在本机项目根目录运行，确保命令 `python` 指向 Python 3；本项目不安装模型、不下载权重，也不接触登录凭据。对于已有 Qwen/llama.cpp 服务，使用本地已授权的 OpenAI-compatible Chat Completions 端点和真实服务模型 ID，**不是原 extract.py 自定义接口**。无此服务时不要虚构 URL，不要另开 GPU 来做形式验证。

```sh
python -B jarvis_first/workbench/lookup.py prepare
node judge/one-live-call.cjs
# 仅当已在私有环境配置上面的 RETEST_MODEL_* 且同意消耗一条请求时：
node judge/one-live-call.cjs --one-live-call > first-live-result.json
```

第一条 Node 命令只读取配置状态，不访问模型。第二条只向配置提供方发送一条带随机件号的全新合成交班，成功或失败均不重试。若模型给出正确矩阵，脚本才继续在真实手机 HTTP 路径模拟人工核对并实际查询 R1 文件、生成未签认小票。这是**随机化公开冒烟、非独立盲测、非真人复核**。输出保留业务响应、模型服务自报字段与请求摘要，但不打印密钥、完整地址或会话证明。若失败请原样保留首答。确切环境下有授权模型时，另由新手实际走一次 /live。无配置时返回 UNCONFIGURED_NO_CALL，本轮只有该状态和协议模拟结果，没有真实新模型成绩。

当前 /live 在真实 R1.1 手机源上，复用了实际 Sonnet v3 视觉来源（CSS色彩/分隔、进度、固定按钮与低动态），**没有复用单点默认确认，也不是原版 v3 四题复测逐帧复刻**。新入口三态是「已做／明确未做／无法确认」，计划保留在证据；「建议与原话不符」另行阻断。原 /study 仍是旧的本机十题练习，不能拿它代替陌生输入评测。新输入修改后撤销陈旧结果、修改前置项重置后续核对。端到端软件测试不是当日真实 LLM 或真人成绩，保留原有负结果。第三方 HTTP 输入不可信，持有真实模型令牌的服务器**只能绑定回环或独立可信访问控制**，不得直接公开线上端口。

材料入口：[本轮独立验收](judge/evidence/12-23-独立验收摘要.md)、[演示录制说明](judge/media/RECORDER.md)、[历史基线 README](judge/archives/README-v0.6-历史原文.md)。复盘全文和包含 gold 的私有审计不作为新题。
