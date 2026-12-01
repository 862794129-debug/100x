<p align="center">
  <img src="plugins/100x-ad-rebuild/docs/readme/100x-ad-rebuild-hero.svg" alt="100x 改片：原片加你的产品资料，出一条只换了产品的新广告" width="100%">
</p>

# 100x 改片 · Claude Code 插件

把一条现成的广告换成你的产品：人物、场景、镜头、剪辑节奏和声音保持原片，只重新生成出现旧产品的那几段，再按原片的剪辑点放回去。

**版本**：0.1.0 · **插件**：`100x-ad-rebuild` · **插件市场**：`100x-studio` · **默认通道**：100x，视频默认 MiniMax H3

---

## 它做什么

- **只换产品**：先切出原片里出现旧产品的段落，只重做这几段；其余画面、配音、音乐原样保留。
- **每一步都在你电脑上留底**：拆片结果、产品资料、提示词、每一版生成和评审，都写在 `改片/<短名>/` 里，能看、能改、能接着做。
- **不绑定生成方**：生成默认走 100x，也可以换成你自己的 MCP 或 API key；剪辑、合片一直用本机的 ffmpeg。

---

## 快速安装

### 1. 准备

| 东西 | 说明 |
|---|---|
| Claude Code | 终端版，或桌面端的 Code 页签 |
| Node.js 22 以上 | 跑插件里的脚本和 100x 连接插件 |
| ffmpeg 7 以上（含 ffprobe） | 切镜、抽帧、剪辑、合片都靠它。Mac：`brew install ffmpeg`；Windows：装 ffmpeg 完整版并加进 PATH |
| Python 3（可选） | 视频识别的自检脚本用它，没有也能做 |
| 生成通道 | 默认用 100x，要一个 100x 账号；也可以接你自己的，见[换通道](#换通道) |

### 2. 安装

```bash
claude plugin marketplace add 862794129-debug/100x
claude plugin install 100x-ad-rebuild@100x-studio
claude plugin install 100x@100x-studio
```

第二条装改片插件；第三条装 100x 连接插件，默认通道要用它，已经装过的可以跳过。

### 3. 连接 100x

新开一个 Claude Code 会话（已开的会话先运行 `/reload-plugins`），发「连接 100x」。在弹出的浏览器页面核对连接码，点「允许连接」。不用把密码或令牌发给 Claude。

---

## 怎么用

在放片子的文件夹里打开 Claude Code，直接说：

| 你说 | Claude 做 |
|---|---|
| 「把这条广告换成我们的产品」，附原片路径和产品资料文件夹 | 走完整条流程，到成片 |
| 「先拆一下这条片」 | 只做视频识别 |
| 「整理一下这个产品的资料，看缺哪些图」 | 只做产品参考图 |
| 「这一段的提示词帮我改一下：袋子要平放」 | 只改这一段，出下一版 |
| 「用 mock 通道把流程先走一遍」 | 不花钱试跑，出占位成片 |

花钱之前，Claude 会先说要生成什么、报价多少，等你同意再提交。

---

## 工作流程

<p align="center">
  <img src="plugins/100x-ad-rebuild/docs/readme/100x-ad-rebuild-workflow.svg" alt="六步流程：视频识别、产品参考图、提示词、生成、评审、合片；只有生成走通道，其余在本机" width="100%">
</p>

| 步骤 | skill | 产出（都在 `改片/<短名>/` 下） |
|---|---|---|
| 01 视频识别 | `video-breakdown` | `breakdown/`：切镜、抽帧、台词、拆解单、产品段表 |
| 02 产品参考图 | `product-pictures` | `product/`：事实卡、分好组的产品图、缺图清单 |
| 03 提示词 | `shot-prompts` | `shots/<段>/v<N>/prompt.md`：分镜计划和每一版提示词 |
| 04 生成 | 通道 | `shots/<段>/v<N>/output.mp4`：报价、任务号、花费都记在 `request.json` |
| 05 评审 | `shot-prompts` | `review.json`：和原片逐段对照打分，不过关就按扣分改提示词 |
| 06 合片 | `film-assembly` | `film/`：放回原片、换字幕、混音，出成片和左右对照片 |

整条流程由 `ad-rebuild` 串起来，从它开始就行。

---

## 换通道

<p align="center">
  <img src="plugins/100x-ad-rebuild/docs/readme/100x-ad-rebuild-channels.svg" alt="skill 只写步骤，通道文件把每一步对到具体工具：100x 默认、mock 试跑、你自己的" width="100%">
</p>

skill 只写「上传、生图、生视频、查进度、取结果」这些步骤，每一步交给谁做写在通道文件里：

| 通道 | 用途 | 说明 |
|---|---|---|
| [100x](plugins/100x-ad-rebuild/channels/100x.md) | 默认 | 100x 自建通道，按 100x 积分计费；视频默认 MiniMax H3 |
| [mock](plugins/100x-ad-rebuild/channels/mock.md) | 试跑 | 不花钱、不联网，出占位画面，用来先把流程走通 |
| 你自己的 | 自选 | 照 [TEMPLATE.md](plugins/100x-ad-rebuild/channels/TEMPLATE.md) 在项目里写 `.ad-rebuild/channels/<名字>.md`，再跟 Claude 说「用 <名字> 通道」 |

换通道不用改 skill。通道怎么找、回执长什么样，见[通道说明](plugins/100x-ad-rebuild/channels/README.md)。

---

## 里面有什么

```
skills/
  ad-rebuild/        换产品：整条流程（从这里开始）
  video-breakdown/   视频识别：切镜、抽帧、台词、产品段、组件库
  product-pictures/  产品参考图：事实卡、分组标状态、补图模板、对照真品检查
  shot-prompts/      分镜提示词：写提示词、润色、评审标准
  film-assembly/     合片：放回原片、字幕、声音、交付
channels/            通道：每一步交给谁做（100x、mock、你自己的）
scripts/
  media.mjs          本机 ffmpeg 工具：node scripts/media.mjs 看用法
  mock-channel.mjs   假通道
docs/readme/         本页插图
```

---

## 更新

```bash
claude plugin marketplace update 100x-studio
claude plugin update 100x-ad-rebuild@100x-studio
claude plugin update 100x@100x-studio
```

更新后新开会话，或在已开的会话里运行 `/reload-plugins`。
