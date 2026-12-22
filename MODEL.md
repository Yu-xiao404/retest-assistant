# v0.6 本地模型与回归方法

模型沿用 [Qwen2.5-1.5B-Instruct-GGUF](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF) Q4_K_M。权重约 1.12 GB，未放进压缩包。使用原缓存，启动时校验 SHA-256 为 `6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e`。云端环境为 Linux x64、Python 3.12、llama-cpp-python 0.3.38 CPU。推理使用原来的 2048 token 上下文、3 线程、temperature=0、seed=42、max_tokens=16。变更了抽取提示和受限输出词表。

在项目根目录启动本机服务，保留该终端。

    PYTHONPATH=/workspace/scratch/audit/llamacpu python -B extract.py /workspace/scratch/audit/model.gguf

其他已装同版本依赖的电脑可运行 `python -B extract.py /本地权重路径/model.gguf`。打开 <http://127.0.0.1:8765/>，确认板版 R1。粘贴完整原话，点「本机模型抽取并核对」。案例按钮会直接显示规则结果，须再点模型按钮才会发起请求。端口 8764 和双击 HTML 仅运行规则。请勿输入真实公司资料。Ctrl+C 停止服务。

## 实际分工

1. 页面按原文字符位置保留事件片段。逗号后的读数可与前面的对象及通道合并，新的件号或通道可开启另一事件。单纯的资格描述、明确未测、存疑和无关信息单独标记。字母加数字的件号可含连字符。对没有测量候选的文本页面明确说明未调用模型。
2. 每次 /extract 传入整段原文和候选引文的起止位置。服务核对引文与 UTF-16 偏移，针对每个候选在完整交班中抽取读数标签。模型原始输出只有「偏高」「正常」「不明」。对象、件号、通道、否定、资格和相互矛盾的记录由文字规则检查。只有与引文相符的结果才能用于派点。未测和资格信息不要求模型猜一个读数。
3. 页面核对字段顺序、引文、数值和标签，再交给相同的固定判定函数。原板版、双网表、引脚和文件摘要校验通过后才显示接线点。模型服务失败、截断风险或字段冲突时不自动切换成纯规则。录入限 2000 个 UTF-16 码元，实际还受每次推理的上下文和 90 秒请求时限约束。
4. 仍可能漏掉省略主语、长距离指代、非标准编号、未覆盖的否定或多次维修先后关系。模型只复核规则选中的读数候选，规则漏掉的内容可能未被复核。拒绝、追问和未调用模型也须如实保留。无法可靠判断时，先由人逐项确认原测、换路和参考件记录。

## 可复现的开发检查

在第二个终端、同一目录中运行。浏览器检查用 Playwright 和 /usr/bin/chromium。请将输出保存到新位置，保留包内原始日志。

    node test.cjs
    node validation/test_evidence.cjs
    python -B validation/test_board.py
    python -B validation/test_regression06.py
    python -B validation/test_model.py

- 前两项为纯规则和证据检查。第三项仅在临时副本上验证 R1 映射与拒绝给点，需端口 8764 空闲。
- 第四项先经真实模型按钮运行公开样例，再按 v0.5 原顺序跑六条已知题。输出见 evidence/v06-model.jsonl。raw 为题面，request 为完整请求，raw_response 为模型接口响应，fields 中 field 是解码后的模型原话，facts 为带位置的文字证据，action 和 wiring 为页面最终动作与点位。ms 从点击前计至结果区可见，含浏览器和服务时间。请求及结果均可回查。
- 第五项用虚构基线检查既有六条模型回归及断连保护。输出见 evidence/v06-numeric.jsonl。evidence/model.jsonl 是 v0.4 历史数据。
- 旧题脚本包含预期结果，只用于开发。待 Dot 独立提供新六题后，按封存顺序逐题首次运行，保留失败，冻结预测后再独立评分。不得将旧题回归计入新题成绩。
