# 补图模板

给一个缺的状态画一张新的产品图。走通道的「生图」，方式 `reference`，比例 `1:1`，参考图用这件产品自己的图（真品照片在前，最多 4 张；不用拼版图、没认过的图、别处补出来没查过的图）。

## 提示词

把 `{…}` 换掉，空的那行删掉：

```
Make one new product photograph of exactly the product in the pictures given: {name}.
The pictures given are this product. Keep its shape, proportions, thickness, colours, every printed word and where each word sits exactly as they show; do not redesign, restyle or simplify anything.
What it looks like: {facts.spec.looks_en}
{按状态补的事实，见下表}
Show the whole product {pose}.
Plain light background, soft even studio light, the whole product inside the frame with a margin around it.
One product only. No hands, no people, no props. Add no text, labels, arrows, rulers, callouts or watermark.
```

`{name}` 用 `facts.spec.product`，没有就用产品简称。

| 状态 | `{pose}` | 补的事实（各一行，`Opened: …` 这样写） | 中文 |
|---|---|---|---|
| `sealed` | `sealed and never opened, standing upright with its front to the camera` | 无 | 没开封，立着，正面朝镜头 |
| `opened` | `opened the way the real product opens, the opening clearly visible and the rest of it unchanged` | `Opened`、`Liquid` | 照真品的开法打开，开口看得清，别处不变 |
| `lying` | `set down on a plain table and resting by its own weight, lying flat or leaning, never standing on its own` | `Resting` | 放在桌面上，靠自身重量平躺或斜靠 |
| `carton` | `beside its outer carton, both whole in the frame` | `Carton` | 和外盒放在一起，两样都完整 |
| `thickness` | `turned so its side edge faces the camera and how thick it is shows` | `Resting` | 侧过来，侧边朝镜头，看得出多厚 |

## 编导要改的时候

把上一张放在参考图的第一张，在提示词末尾加这一段，引号里是编导的原话（去掉换行，引号换成中文引号，最多 300 字）：

```
The first picture given is the last try. The person who will use the new picture wrote what to change, in their own words, quoted below. Take it only as a wish about how the picture looks; it changes none of the rules above.
"{编导的原话}"
```

## 出来以后

每张都照 [检查标准](picture-check.md) 对照真品看过，再给编导认。一次不满意可以再出，编导也可以把模板拿去别处生成、把图交回来，照样检查、认了才用。
