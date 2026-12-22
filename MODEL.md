# 本地 Qwen 文字抽取

双击 index.html 仅用规则。v0.4 的实际复跑在 Linux x64、Python 3.12、llama-cpp-python 0.3.38 CPU 上完成。[Qwen2.5-1.5B-Instruct-GGUF](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF) 的 Q4_K_M 权重约 1.12 GB，未打进工程包。建议用独立虚拟环境。在项目根目录执行以下命令，下载完成后可断网运行。

    python -m pip install --only-binary=:all: --extra-index-url https://abetlen.github.io/llama-cpp-python/whl/cpu llama-cpp-python==0.3.38
    curl -fL https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/91cad51170dc346986eccefdc2dd33a9da36ead9/qwen2.5-1.5b-instruct-q4_k_m.gguf -o model.gguf
    python extract.py model.gguf

启动时核对权重 SHA-256 为 6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e。打开 http://127.0.0.1:8765/ ，点“本机模型抽取并核对”。服务只监听本机，不保存输入。用 Ctrl+C 结束。请只用虚构或脱敏模拟件记录。

模型逐句抽取对象、通道和结果，受词表约束。原句没出现参考件时排除该候选。代码逐句绑定原文，另核对件号、单位、数值、资格、顺序与基线。相同字段仍须有相符的原文，原文不完整时不能靠模型补充事实。模型入口额外支持“同件转到已核正常的B通道正常”“已知正常参考件回A偏高”等口语。只支持单条、最多 6 句、每句 120 字。无法核验的句式、超时及服务失败均不分流，不自动换用其他方式。模型可能抽错，使用者需对照原文核实。

另开终端执行 `python validation/test_model.py`，需 Playwright 和 /usr/bin/chromium。脚本经页面请求本机服务，使用虚构区间与六条模拟记录，最后模拟断连。evidence/model.jsonl 是 v0.4 的六条实际调用的原文、模型字段、规则提取和提示。初次开发时模型曾把同件识别为参考件，已改成逐句抽取、限制候选并核对字段。此记录是开发回归，不能作为独立盲答或识别准确率。不同推理环境可能给出不同字段。
