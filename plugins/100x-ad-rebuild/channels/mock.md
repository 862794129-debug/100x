# 通道：mock（假通道）

不花钱、不联网：用本机 ffmpeg 造占位图片和视频，回执格式和真通道一样。用来先把整条流程走一遍，或者确认换了通道以后流程照样走得通。出来的片子只有色块和推镜，不能交付。

命令都在插件的 `scripts/mock-channel.mjs`，生成的文件放在当前目录的 `.mock-channel/`（环境变量 `MOCK_CHANNEL_DIR` 可换）。

| 步骤 | 怎么做 |
|---|---|
| 上传 `upload` | `node scripts/mock-channel.mjs upload <文件>` → `asset_id` |
| 报价 `quote` | 没有，花费是 0 |
| 生图 `image` | `node scripts/mock-channel.mjs image --prompt "<提示词>" [--refs <编号,编号>] [--ratio 9:16]`：有参考图就把第一张放进画面 |
| 生视频 `video` | `node scripts/mock-channel.mjs video --prompt "<提示词>" --seconds <秒> [--ratio 9:16] [--first <编号>] [--refs <编号,…>]`：有图就在第一张图上推镜，没有就出色块 |
| 查进度 `task` | `node scripts/mock-channel.mjs task <任务号>`；生成是当场做完的，状态一定是 `succeeded` |
| 取结果 `fetch` | `node scripts/media.mjs fetch <file:///… 链接> <文件>` |
| 余额 `balance` | `node scripts/mock-channel.mjs balance` |
| 听写 `transcribe` | 不听写，返回空；视频识别走本机备选 |
| 看片 `watch` | 没有 |
| 整套换产品 `rebuild` | 没有 |

型号：图片 `mock-image`，视频 `mock-video`。秒数 1–30，比例 `9:16`、`16:9`、`1:1`、`3:4`、`4:3`。
