# 真屏录制复现说明（内部）

本环境 Chromium 包装器存在，但实际浏览器二进制缺失；尝试 Playwright 官方下载无头 Chromium 返回 HTTP403，Qt WebEngine 的 Python 模块也不存在。**本轮未制成视频，不提供截图拼接冒充真实录屏。已实际执行录制脚本，R1 prepare 与独立 HTTP 健康检查通过，失败点是 /usr/bin/chromium 的 exec: /usr/lib/chromium/chromium: not found（127）。服务器已终止；没有视频或截图。**

在有 Chromium/Playwright 和 FFmpeg 的云端工作区，先以冻结版源码（不是本次调试目录）运行：

```sh
python -m playwright install chromium
python judge/media/record_review.py /path/to/frozen-repository /path/to/new-output-directory
```

已经有本地 Chromium 时可加 `--chromium /path/to/chromium`，需 Playwright 的视频录制依赖正常。脚本不读密钥，移除 RETEST_MODEL_* 环境变量，只使用已记录的真实公共模型回执。在独立复制目录启动真实 HTTP 服务器、真浏览器，自动操作实际界面：历史模型回放 → 5项人工复核仿真 → R1唯一补项 → 小票真实下载校验 → 错版 → 建议与原话不符的拒绝。源文件及会话目录不被覆盖。

生成后核对 MP4 三个样本帧（开头、单一补项、小票与错版），ffprobe 分辨率/时长/帧率、对应源码哈希。不要丢弃任何失败或未达预期证据。脚本只能证实自动化 UI 真实交互，不能充当真人、实物或实时模型测试；当前环境浏览器缺失，脚本语法可验但录制入口仍待真实浏览器执行。
