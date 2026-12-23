# R1.1 手机核对版原始来源与证据边界
原始 ZIP SHA256: 2b821351f9d04f4bd933bbe9fc2890d1e8a3fefbf45cdd79efb884a6169e81bc（共 99 文件；CRC 与 SHA256SUMS 核对全过；baseline/original.zip 等于此前冻结便携包 SHA256 c515d1d620426ce1eb015586c50f7356280fc062c4253e77d11898ad63cb873b）。
mobile/ 四文件逐字节复制；archived-browser-results.json 与 original-regression.py 是从原包复制的原始自动化浏览器测试记录与脚本。原始脚本依赖 baseline/study/sessions.jsonl，该真人原始日志仅保留于私有冻结原包，不随代码导入；尚未在本仓重跑。此结果仅表明 10 个预编虚构例、模拟浏览器触控/手机尺寸与错误拦截通过旧版本测试，不等同真实设备/新模型/真人多组体验。
原始 README：Node 20+ / Python 3.10+，离线模式。原 server require 指向 '../candidate/'；导入提交逐字节保留，路径调整与实时模型接入须后续独立提交，不能谎称原样代码在新仓路径可运行。真实用户日志与带数据的截图只留私有源包。保留冻结 R1 硬件，不放行、不控制设备。
