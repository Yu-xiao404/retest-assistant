# 复测工作台（本地可复验便携材料，未正式发布）

## 三步运行
最低环境：Node 20+、Python 3.10+；无需另装库。
1. 解压到独立目录，进入 jarvis_first/workbench。
2. 执行 python -B lookup.py prepare，生成单独缺B2测试夹具；不会改动R1源。
3. 执行 node server.cjs。浏览器打开 http://127.0.0.1:18743/（手工录入）或 /ai（人工复核+真实已录业务回执离线回放+通用C本地文件导入）。关服务 Ctrl+C。
体验三步：先打开 /ai → 点真实公开案例 → 核对两格（异常件另路、已知正常参考件原路）的实际完成/未做、确认资格，再查看中文结论与折叠审计。AI页须逐项核对原文、明确未做才允许展示补项草案；计划/无记录/未知不会自动变成未做。测量时资格也需独立确认。所有输出 release=false，signature=null。导出的收据是草案不是签字。

## 自测
先关闭服务，工作台目录依次执行：
  node http-test.cjs
  node d-guard-http-test.cjs
D护栏自测覆盖：同一已录回执缺二次确认不出点、明确待做才建议、通用合成C新案例、篡改、双未知须双问、导出保存。旧 ai-http-test-results.json / matrix-http-results.json / generic-http-results.json 属历史契约原始冻结结果，不能作为新版通过，亦不为兼容旧测试而放宽新护栏。
独立D2守卫（非当前网页判定，不可替代新版工作台验收）另可进入 jarvis_first/decision-guard-v2，执行：
  python -B test_temporal.py
  python -B crosscheck.py
  python -B verify-crosscheck.py
D2验证独立测量时资格证据；旧D 15,552状态仅研发历史，不属于D2成绩或网页覆盖。D2与网页14例对照，13个可映射动作一致，同号身份例D2追问/网页拒绝且14例查点资格一致。
进入 jarvis_first/live-kit，执行：
  python -B live.py --out public-evidence.json
默认离线回放真实公开F18/G24业务回执。此命令不调用网络；若输出已存在，请使用新文件名。不要将回放说成当前模型实时响应。可选live仅接受固定哈希公开虚构题，需用户授权并使用既有可信CLI；本包不附API凭据、配置或原CLI。

## R1来源与数据最小化
原v0.6整包整体SHA验真后只提取R1的11个制造与校验文件，未纳入原Git历史。candidate1/board-reference/PROVENANCE.json记录原整包SHA、各原文件SHA与裁剪ZIP的SHA；便携校验器仍验证裁剪包和原manifest全部成员、PCB/原理图一致、点位唯一，另列原整包来源SHA。原整包可另用哈希复核，不为便携运行所必需。PACK-MANIFEST.json列每个受控文件的SHA和大小。
两条真实公开业务回执仅保留必要业务字段、输入摘要、计时、HTTP状态和服务报告模型标识；不包含私人提示、密钥、内部reasoning、聊天或真实公司数据。live-kit使用哈希固定的公开虚构回执/提示。通用C样例是模拟本地数据，不是真实模型调用，模型身份未经独立认证。

## 局限
只基于导出的低压无源R1工程静态参考，未连接EDA现场或测量仪器，也未买板/测量实物；没有纸卡同任务实测或节时、减少漏项收益证明。网页实测为本机HTTP和脚本语法，未核验浏览器像素。人工勾选/原文命中不保证语义或物理事实，更不是执行授权。未正式发布。

## 可选跨班演示
进入 jarvis_first/shift-replay，运行 node development.test.cjs；全合成事件账本：计划不算未做、明确未做仅一次待核建议、后班实测登记停止、旧票/分叉拒绝。无现场、数据库并发或事务保证。另可在执行 live-kit --out clean-offline-evidence.json 后回工作台运行 node verify-live-import.cjs，验证离线凭据回执导入，不发请求。
