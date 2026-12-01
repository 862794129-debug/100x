# 100x 改片 · Claude Code 插件

把一条现成的广告换成你的产品：人物、场景、镜头、剪辑节奏和声音保持原片，只把出现旧产品的那几段重新生成，再按原片的剪辑点放回去。Claude 在你电脑上一步步做，每一步的说明、模板、检查单都在这个仓库里，能看能改。

```
视频识别 → 产品参考图 → 提示词 → 生成 → 评审 → 合片
```

## 要准备什么

| 东西 | 说明 |
|---|---|
| Claude Code | 终端版或桌面端的 Code 页签 |
| Node.js 22 以上 | 跑插件里的脚本和 100x 连接插件 |
| ffmpeg 7 以上（含 ffprobe） | 切镜、抽帧、剪辑、合片都在本机用它。Mac：`brew install ffmpeg`；Windows：装 ffmpeg 完整版并加进 PATH |
| Python 3（可选） | 视频识别的自检脚本用它，没有也能做 |
| 生成通道 | 默认用 100x（要一个 100x 账号）；也可以接你自己的，见 [通道](plugins/100x-ad-rebuild/channels/README.md) |

## 安装

```bash
claude plugin marketplace add 862794129-debug/100x
claude plugin install 100x-ad-rebuild@100x-studio
claude plugin install 100x@100x-studio
```

第二条装改片插件，第三条装 100x 连接插件（默认通道用；已经装过 100x 插件的可以跳过）。装好后新开一个会话（已开的会话先运行 `/reload-plugins`），发「连接 100x」，在浏览器里核对连接码、点「允许连接」。

更新：

```bash
claude plugin marketplace update 100x-studio
claude plugin update 100x-ad-rebuild@100x-studio
claude plugin update 100x@100x-studio
```

## 怎么用

在一个放片子的文件夹里打开 Claude Code，直接说：

- 「把这条广告换成我们的产品」，附上原片路径和产品资料文件夹。
- 「先拆一下这条片」：只做视频识别。
- 「整理一下这个产品的资料，看缺哪些图」：只做产品参考图。
- 「这一段的提示词帮我改一下：袋子要平放」：只改某一段。
- 「用 mock 通道把流程先走一遍」：不花钱试跑。

Claude 会在当前文件夹建 `改片/<短名>/`，每一步的结果都放在里面。花钱之前会先告诉你要做什么、花多少。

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
```

## 换通道

生成默认走 100x，视频默认 MiniMax H3。想用别家的 MCP 或你自己的 API key：照 [channels/TEMPLATE.md](plugins/100x-ad-rebuild/channels/TEMPLATE.md) 在你项目里写一份 `.ad-rebuild/channels/<名字>.md`，把每一步对到你的工具上，然后跟 Claude 说「用 <名字> 通道」，skill 不用改。剪辑合片一直在你电脑上做，跟通道无关。
