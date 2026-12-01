# 事实卡模板

把资料整理成 `facts.json`。资料编号为 资料 1..N（按 `materials/` 里的文件名排序）。

## 写什么

```json
{
  "name": "产品简称",
  "spec": {
    "brand":       {"value": "品牌名，照印的写", "zh": "", "src": [1]},
    "product":     {"value": "产品名，照印的写", "zh": "", "src": [1]},
    "category":    {"value": "什么品类", "zh": "", "src": [2]},
    "size":        {"value": "净含量、数量、包装尺寸，照印的写", "zh": "", "src": [2]},
    "benefit":     {"value": "标签上自己说的用途，用标签的原话", "zh": "", "src": [3]},
    "extreme":     {"value": "最抓人的一个说法或数字", "zh": "", "src": [3]},
    "looks_en":    {"value": "English: the packaging precise enough for an image model: shape, colours, every printed word and where it sits", "zh": "", "src": [1]},
    "use":         {"value": "English: how a person uses it, step by step as a hand would do it", "zh": "", "src": [4]},
    "opened":      {"value": "English: what it looks like once opened, how exactly it opens", "zh": "", "src": [4]},
    "carton":      {"value": "English: the outer box, if any: shape, size against the product, every printed word; empty when there is none", "zh": "", "src": [5]},
    "resting":     {"value": "English: how it lies or stands when put down", "zh": "", "src": [1]},
    "liquid":      {"value": "English: what is inside (colour, thickness), or empty when not a liquid", "zh": "", "src": [4]},
    "ingredients": {"value": "English: every active ingredient as printed, comma-separated, without amounts", "zh": "", "src": [2]},
    "say_as":      {"value": "生造的名字怎么念：written = said", "zh": "", "src": []}
  },
  "selling": [{"zh": "卖点", "en": "in natural ad English", "tag": "功效|成分|用法|口味|背书|保障|促销|规格|外观", "src": [3], "check": false}],
  "pains":   [{"zh": "买家的痛点", "en": "…", "tag": "短标签", "src": [3], "check": false}],
  "keywords": {"product": [], "pain": [], "people": [], "rivals": []},
  "rules": {"only": ["说法最多说到哪"], "never": ["不能说的词和说法"], "check": ["资料互相矛盾、或只有一处弱证据的说法"]},
  "missing": ["广告常用、但现有的图里没有的产品角度"]
}
```

每一项 `spec` 都另写一份中文 `zh` 给编导看（品牌和产品名照印的写）。`src` 写这条事实来自哪几份资料。

## 图片表 pictures.json

```json
{"pictures": [
  {"file": "materials/03.jpg", "material": 3,
   "group": "条袋正面", "label": "简短中文说明",
   "real": true, "use": true, "unused": null,
   "state": ["sealed"],
   "about_en": "one English sentence on what the picture shows",
   "approved": false, "retired": false}
]}
```

- `group`：这张图拍的是什么，比如 条袋正面 / 盒子背面 / 开封 / 液体 / 使用场景。
- `real`：是这件产品的照片或忠实的印刷文件。
- `use`：干净的产品包装图，视频模型能照着画。
- `unused`：不用的原因（竞品、模糊、重复、与产品无关），能用的写 null。
- `state`：`sealed`、`opened`、`lying`、`carton`、`thickness` 里它显示的那几个。

## 规则

- 每张图都要有一行，一张不落。
- 只用资料里有的；不编数字。资料矛盾时两个都放进 `rules.check`，对应事实标 `check: true`。
- 标签或产品记录写明的（名字、品类、数量、规格、用量、成分、用法、外观）是事实，填进 `spec`，可以当卖点。
- 资料自己标了说法的级别（已批、待审、禁用之类）时：没批的功效说法放 `rules.check`，禁用的放 `rules.never`，不放进卖点。
- 资料说某个尺寸或图已作废，就用现行的那个。
