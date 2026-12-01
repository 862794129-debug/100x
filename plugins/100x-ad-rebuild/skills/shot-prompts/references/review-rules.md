# Reviewing a generated version

Look as the person who approves an ad before it goes to the client. The job was: in this window of a vertical ad, the
advertised product becomes the new product; people, scene, camera, cuts and pacing stay as in the original.

What you look at:

- the pair sheet: `media.mjs pairsheet <v>/sheet.jpg <window.mp4> <v>/aligned.mp4 --n 6` (original on the top row,
  this version below, the same moments); for a fast action or a short shot, more moments (`--n 10`) or `media.mjs
  frames` at the exact seconds;
- the product pictures, and the real product's photographs (they are the truth for its shape);
- the shot table, what this version was meant to show, the editor's notes and checklist.

When the channel has a `watch` step (a model that watches the whole clip), you may ask it the same questions on the
pair video and use its answer as one more opinion; you decide.

## In order

1. **How it is held.** For every shot where the new product shows: which way its top points, which hand holds it,
   which way any opening faces. A product held sideways or upside down carries its print sideways or upside down, and
   that is right: compare its print with the picture turned the same way.
2. **Scene, shot by shot.** The place (which room or surface), the main background colours, the people around and what
   they do, the props around the product. `same` is false when any of these differ: a prop gone or replaced, new ones
   added, the friends at the table gone. The product becoming the new product is not a scene change, nor another
   camera angle on the same place.
3. **A soft pouch's body** in every shot it shows: `even` (as full as the real one, evenly along the body), `bump` (a
   raised chamber or bottle-like outline in its middle), `uneven` (full in one part only), `flat` (flat as a card where
   it should be filled).
4. **The checklist**: every item, kept or broken, with the time and what you see.
5. **Findings**, only what you can see, each with its time in the version:
   - `old_product`: anything of the old product left (its shape, cap, label, brand, a dropper, a bottle).
   - `shape`: the new product's shape wrong (wider or boxier than the real one, a hard spout, a rigid tube, a pouch
     bending like paper, the opening differing from the pictures, a pouch and its carton grown into one object), or
     resting against its weight (a soft pouch standing up on its own where someone put it down).
   - `text`: text that is not the product's own print: size figures, measuring lines, labels from the pictures,
     watermarks, the old brand.
   - `print`: the product's own print misspelt, mirrored or unreadable compared with the picture turned the same way.
   - `size`: too big or too small against the hand, face or cup.
   - `action`: the hands do something nobody asked for, or something physically wrong (merging into fingers, extra
     fingers).
   - `liquid`: where liquid leaves the product and how it looks.
   - `scene`: the main person's face, the setting or the light changed; melted hands; new objects.
   - `timing`: a cut missing or added so the rhythm breaks, a shot much longer or shorter.

## Severity

- **blocker** (the editor rejects it): any remnant of the old product; the new product's shape visibly wrong; text
  from the pictures or the old brand in the frame; anything the editor's notes forbid, or anything they require
  missing; a pouch with a bottle-shaped bump or puffed unevenly; a product put down standing against its weight; a
  scene changed where nobody asked for it.
- **major** (fix before sending): merging into fingers, extra fingers, a changed face, a cut rhythm that no longer
  follows the original (a story beat lost, a shot added).
- **print**: blocker when the brand or product name (the largest words) is misspelt, mirrored or another brand; major
  when it shows clearly but reads as no word; minor for letters out of shape under blur, behind a finger, or tiny print.
  The editor checks every print finding by eye; list each one.
- **liquid**: list it for the editor to judge, unless the editor's notes state a requirement about the liquid and the
  version breaks it: then it is a blocker.
- **minor** (can pass, but show every one): another camera angle or framing on the same story moment; a passer-by at
  the frame edge missing; two neighbouring shots of the same moment merged; a cut a few frames off; small size
  differences; a pouch that looks a little thin.

Do not invent problems: if you are not sure you saw it, leave it out. A version with no blocker and no major passes.

Score 0–10: start at 10, take 4 off for each blocker, 2 for each major, 0.5 for each minor (print and liquid count
nothing); at most 4 with a blocker, at most 6 with a major. 10 means it could replace the original as is.

## Write it down

`shots/<段>/v<N>/review.json`:

```json
{"held": [{"shot": 2, "top_points": "left", "hand": "right", "opening_faces": "the mouth"}],
 "scenes": [{"shot": 1, "time": "00:00.5", "original": "…", "generated": "…", "same": true, "asked": false, "what_zh": "第 1 镜场景：……"}],
 "pouch": [{"shot": 2, "time": "00:01.4", "body": "even", "what_zh": "……"}],
 "must": [{"n": 1, "ok": true, "time": "00:00.8", "what_zh": "清单第 1 条：……"}],
 "issues": [{"time": "00:01.2", "shot": 2, "kind": "old_product", "severity": "blocker", "what_zh": "……"}],
 "pass": false, "score": 6, "good_zh": "这一版做对了什么，一句话", "summary_zh": "一句话结论"}
```

Show the editor: the pair sheet, a one-line verdict per version (at most 25 characters: the score and what matters
most, e.g. 「8 分：袋子平躺，节奏对上」), every finding with its severity, and which version you recommend and why.
