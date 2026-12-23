# 公共未放行证据入口（独立包，Python 3.10+）
无需依赖用户目录、无需安装库。默认离线回放公开虚构 F18/G24 这一次真实矩阵模型业务回执，明确标注 replay，不会请求模型、不计新首测：
    python -B live.py --out public-evidence.json
开关式实跑（仅公共虚构固定样例，不能上传/输入其他数据）：
    python -B live.py --live --ack-public-fixture --jarvis-cli "/path/to/Jarvis-Public.py" --out new-public-evidence.json
Windows 例：把 /path/to/... 换成你已存在并信任的 Jarvis-Public.py 完整路径；也可预先配置 JARVIS_PUBLIC_CLI 环境变量并省略 --jarvis-cli。CLI须支持既有 --public-stdin。脚本不写入/复制凭据、不读取或打印认证配置、内部推理或URL；不提供任意文本/文件上传及自动重试。输出存在且不覆盖，实时请求失败只留待人核记录，不反复尝试。
模型：live 使用现有 CLI 的默认设置，未提供强行覆盖型号。requested_model_echo（CLI声明的型号）与 network.actual_request_model（捕获请求字段）、returned_model_identifiers（服务返回标识）分别保存；后者为服务报告，非独立可信身份核验。三者缺失则保留空。离线原公开回执真实记录：echo=gpt-6.1-sol，实际请求及返回标识均gpt-6-astra、HTTP 200、18.45s。此记录不是本次重新运行。
模型业务原文：public-receipt.json 的 business_output 字段，即该固定样例唯一原始脱敏业务JSON。只允许已冻结的 public-item.json、public-prompt.txt、public-receipt.json、public-review.json（分别做SHA-256固定校验）。live 只有与公共原文精确对齐、受限字段的业务JSON才保存；其他内容只标为失败，不渲染模型长推理、未知链接或文本。
工作台：offline证据的 import:{item,receipt,review} 可直接交给独立工作台 ai-review.cjs.inspect；实测导入成功，signature=null、reviewRequired=true、release=false。live 另存 candidate_import:{item,receipt,review}（C草稿，待人工核验），不假称新回执被冻结C桥认可；当前导入桥仅接受固定公开原回执。所有路径都不自动派单/放行。matrix_decision.py 为已固定 C runner 的原判定函数，提取用于便携包，不重写。
C 原方案：role-matrix/contract.txt SHA256 5F494957BF55D9CDCF1B4898A68890C9600FB5693E5BBF0CE17402AE2E616F5C；role-matrix/runner.py SHA256 C1135E4180F73A289D6E6AD5EEC12AAFE5EB3EC14D891FC4194B86A58EB9FE6B；原命令 python -B role-matrix/runner.py <仅公开虚构items.json> <新输出目录>，需要同级原 run_provider.py。便携新包命令见上。
版本范围：历史70c70d7为v0.6原作品基线，不包含此独立矩阵/签前工作台/便携模型入口；本包是另存验证材料，未改主仓库或冻结产物，不能当作已发布新版本、硬件验证或竞赛完整作品。原真实公共回执仅是单例，不能用来证明新模型泛化准确。
测试：离线命令实跑、超范围 --input 拒绝、缺 --ack-public-fixture 的 live 拒绝、工作台离线导入实测通过。未重复消耗同一公共样例的真实模型调用。