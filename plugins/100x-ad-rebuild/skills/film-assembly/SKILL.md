---
name: film-assembly
description: 合片：在编导自己电脑上用 ffmpeg 把锁定的生成片段按原片时间放回原片，保留原片声音；需要时重烧字幕、换配音或混音、出对照视频，最后去掉元数据交付成片。改片的最后一步，也可以单独用：剪片、拼接、烧字幕、混音、抽帧对照。不经过任何生成通道。
---

# 合片

全部在本机做，不花钱、不联网。插件目录：本文件往上两级；命令都是 `node <插件>/scripts/media.mjs …`，每条成功时打印一行 JSON，失败时打印中文原因。

## 把新片段放回原片

1. 每段锁定的版本都已经 `fit` 到和原段一样长（`shots/<段>/v<N>/aligned.mp4`）。
2. 写 `改片/<短名>/film/place.json`（路径相对这个文件）：

```json
{"segments": [
  {"start": 12.40, "end": 16.85, "clip": "../shots/P01/v2/aligned.mp4"},
  {"start": 31.02, "end": 36.50, "clip": "../shots/P03/v1/aligned.mp4"}
 ],
 "audio": "original"}
```

编导放弃的段不写，那里保留原片。

3. `media.mjs place <原片> film/place.json film/film.mp4`：原片其余部分原样留着，这几段换成新画面，尺寸和帧率跟原片，声音整条用原片（`audio` 写一个音频文件路径就换成那条）。
4. 抽查接缝：`media.mjs frames film/film.mp4 film/check <每段起点前后 0.1 秒>`，看有没有黑帧、跳帧、画面大小不一。

## 换字幕和声音

台词、歌词或字幕里提到旧产品时：

| 要做的 | 命令 |
|---|---|
| 重烧字幕 | 先把新字幕写成 SRT 或 ASS（时间对齐原片的字幕），`media.mjs burn film/film.mp4 film/new.srt film/film-captions.mp4 --style "FontName=…,FontSize=…,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,Outline=2"`；字体、大小、位置照原片的字幕看着调，先烧一小段给编导看 |
| 换整条声音 | `media.mjs mix film/film.mp4 <新音频> film/film-audio.mp4` |
| 新音频叠在原声上 | `media.mjs mix film/film.mp4 <新音频> film/film-audio.mp4 --original-db -18`（原声压低 18 dB） |
| 剪一段 | `media.mjs cut <视频> <起> <止> <输出>` |
| 首尾拼接 | `media.mjs concat <输出> <片段1> <片段2> …` |

原片画面上烧着旧字幕、又要换新字幕的地方，旧字幕要先抹掉（本插件不带抹字幕的工具）：没有工具就让新字幕的底框盖住旧字幕的位置，并告诉编导。

新的配音或歌曲由通道或编导自己做好，拿回来用 `mix` 合进去。

## 交付

1. `media.mjs probe film/film.mp4`：时长要和原片一样（差不到一帧）。
2. `media.mjs pair <原片> film/film.mp4 film/compare.mp4`，左右对照给编导整条看一遍。
3. 交付的文件已经去过元数据（`place`、`burn`、`mix`、`cut`、`concat` 出的文件都不带来源标记）。别处拿来的文件交付前先 `media.mjs strip <输入> <输出>`。
4. 告诉编导成片在哪、哪几段换了、哪几段保留原片、总共花了多少。
