---
name: shot-prompts
description: 分镜提示词：把要换产品的一段拆成分镜，每个镜头写清新产品在哪、在做什么、场景留什么，写成视频生成提示词（带产品英文描述和参考图）；按编导的意见或评审扣分润色出新一版；出片后对照原片评审，没过就带着扣分重写。改片的第三、五步，也可以单独用：写或改 MiniMax H3 提示词、评审一段生成的视频。
---

# 分镜提示词

插件目录：本文件往上两级。`media.mjs` 指 `<插件>/scripts/media.mjs`。

每段一个目录 `改片/<短名>/shots/<段>/`：

```
window.mp4          这一段的原片（带声音），生成时是 <Video 1>
plan.json           分镜计划
v1/ v2/ …           每一版：prompt.md  request.json  output.mp4  aligned.mp4  sheet.jpg  review.json
```

## 1. 拆分镜（计划）

从视频识别的 `prep/shots.json` 取这一段的镜头和时间（换成段内时间，从 0 起），每个镜头写一行进 `plan.json`：

```json
{"segment": "P01", "seconds": 4.84, "generate_seconds": 5,
 "shots": [
   {"n": 1, "start": 0.0, "end": 1.6,
    "keep_zh": "厨房，暖光，女主站在灶台前，左边窗户，台面上一盆绿植",
    "keep_en": "a warm-lit kitchen, the woman at the stove, a window on the frame left, a potted plant on the counter",
    "product_zh": "右手举着条袋，正面朝镜头，密封",
    "product_en": "she holds the sealed pouch up in her right hand, its front to the camera",
    "pictures": ["sealed"]}
 ],
 "banned": ["旧产品名", "品牌", "dropper", "bottle"],
 "notes": ["编导原话"]}
```

- `keep`：照原片看到的写全：地点、每个人和他在做什么、道具、光线。后面提示词每个镜头都要把场景说出来。
- `product`：新产品在这个镜头里的状态和位置（哪只手、放在哪、正面朝不朝镜头、开没开）。旧产品在做什么，新产品就做同样的事；新产品做不了的（比如滴管滴液换成条袋），改成最接近的、真实可做的动作，并在 `notes` 里写一句给编导确认。
- `pictures`：这个镜头要用的状态（`sealed`、`opened`、`lying`、`carton`、`thickness`），对应到 `pictures.json` 里编导认过的图。
- `banned`：旧产品的名字、品牌、印的字、包装叫法，一个都不能进提示词。
- `generate_seconds`：通道型号支持的、不短于这一段的最短秒数。

把计划用中文给编导过一遍。

## 2. 写提示词

照 [写法](references/write-rules.md) 写，视频型号是 MiniMax H3（100x 默认）时，格式照 MiniMax 官方的 [参考模式指南](references/ref-en.txt) 和它引用的 [基础指南](references/base-en.txt)；通道换了别家型号，照那家的提示词写法和参考素材的叫法，镜头内容和产品描述照样按这里写。存 `v1/prompt.md`：

```
# P01 v1
## prompt
subject_definitions:
...
## 中文
任务类型：参考生成，因为……
[Shot 1] ……
这一版要做到：……
## 参考
<Video 1> = window.mp4
<Picture 1> = product/pictures/sealed-front.png（密封正面）
<Picture 2> = product/pictures/new/thickness-1.png（侧面，厚度）
```

写完照写法最后的「花钱前自己查一遍」逐条查，有问题直接改好再交给生成。

## 3. 评审

照 [评审标准](references/review-rules.md)，每一版出来后：

1. `media.mjs fit <v>/output.mp4 <段长> <v>/aligned.mp4`：生成的片子按段长剪齐（短了最多放慢到 0.8 倍，再短就要重新生成）。生成片开头有一点多余时用 `--skip <秒>` 跳过。
2. `media.mjs pairsheet <v>/sheet.jpg window.mp4 <v>/aligned.mp4 --n 6`，打开看；快动作、短镜头多抽几格。
3. 照标准逐项写 `review.json`。
4. 给编导看：对照图、一句话结论、每条问题和严重程度、推荐哪一版。编导要看动的，`media.mjs pair window.mp4 <v>/aligned.mp4 <v>/pair.mp4`（左原片右新版，带原声）。

## 4. 润色出下一版

两种情况出下一版，都照 [润色](references/revise-rules.md)：

- 评审没过：带着评审的问题改。
- 编导提了意见：他的原话先记进这一段的 `notes`，再改。

从目前最好的一版改，不一定是最新的一版。每一版的提示词都完整存下来，不在旧文件上改，方便编导对比。
