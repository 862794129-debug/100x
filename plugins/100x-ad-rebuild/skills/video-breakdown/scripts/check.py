#!/usr/bin/env python3
"""Check a reverse sheet against the field table, or print the field table.

    python3 check.py <reverse.json> [--prep <prep folder>]   exit 1 and list every problem; prints "ok" when clean
                                                              (--prep defaults to the prep/ next to reverse.json)
    python3 check.py --table                                  the field table as Markdown, for people

The field table is references/fields.json: one row per field with what it means, how to judge it, who reads it and where
it shows. A required field that is missing or empty fails; so do references that point nowhere, times outside the film,
broken slot markup, shots that belong to no lens type, files that are not there, shots or lines that drifted from prep,
new rhetoric words nobody proposed, and placeholder words left in values. Standard library only."""
import argparse, json, re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
FIELDS = json.loads((HERE.parent / 'references' / 'fields.json').read_text(encoding='utf-8'))
TYPES = ('blueprint', 'hook', 'copy', 'visual', 'setting', 'post')
SLOT = re.compile(r'\[([^\[\]|]+)\|([^\[\]|]+)\]')
# TODO and TBD count only as the whole value or right before a colon (TODO: / TBD：): Spanish and Portuguese "todo"
# (all) is a word, also in all-caps on-screen text such as POR TODO EL CUERPO
PLACEHOLDER = re.compile(r'^\s*(?:TODO|TBD)\s*$|(?:TODO|TBD)[:：]|待补|待填|占位|(?i:lorem|xxx)')
EPS = 0.05


def walk(node, parts, at):
    """Yield (path, value) for a dotted path where `name[]` steps into every item of a list."""
    if not parts:
        yield at, node
        return
    head, rest = parts[0], parts[1:]
    many = head.endswith('[]')
    key = head[:-2] if many else head
    if not isinstance(node, dict) or key not in node:
        yield f'{at}.{key}' if at else key, None
        return
    val = node[key]
    here = f'{at}.{key}' if at else key
    if many:
        if not isinstance(val, list) or not val:
            yield here, None
            return
        for i, item in enumerate(val):
            yield from walk(item, rest, f'{here}[{i}]')
    else:
        yield from walk(val, rest, here)


def empty(v):
    return v is None or v == '' or v == [] or v == {}


def texts(node):
    if isinstance(node, str):
        yield node
    elif isinstance(node, dict):
        for v in node.values():
            yield from texts(v)
    elif isinstance(node, list):
        for v in node:
            yield from texts(v)


def norm(t):
    """Line text without slot markup, case and punctuation, to compare with the transcript."""
    return re.sub(r'[^0-9a-z\u4e00-\u9fff]+', '', SLOT.sub(r'\1', t or '').lower())


def check(doc, prep=None, base=None):
    """base: the folder reverse.json sits in; every path in the sheet is relative to it."""
    if prep is None and base and (Path(base) / 'prep').is_dir():
        prep = Path(base) / 'prep'
    err = []
    say = err.append
    vocab = FIELDS['vocab']
    if doc.get('contract') != FIELDS['contract']:
        say(f"contract 应为 {FIELDS['contract']}，现在是 {doc.get('contract')!r}")
    seconds = (doc.get('film') or {}).get('seconds') or 0
    comps = doc.get('components') or []
    by_type = {}
    for c in comps:
        by_type.setdefault(c.get('type'), []).append(c)
    for t in TYPES:
        if len(by_type.get(t, [])) != 1:
            say(f'组件 {t} 应恰好 1 个，现在 {len(by_type.get(t, []))} 个')
    for t in by_type:
        if t not in TYPES:
            say(f'不认识的组件类型 {t}')

    # required fields from the table
    for f in FIELDS['fields']:
        if not f.get('required'):
            continue
        root, _, rest = f['path'].partition('.')
        if root in TYPES:
            for c in by_type.get(root, []):
                for v in c.get('versions') or []:
                    if f.get('originalOnly') and v.get('id') != 'original':
                        continue
                    for p, val in walk(v, rest.split('.'), f"{c.get('id')}@{v.get('id')}"):
                        if empty(val):
                            say(f"缺 {f['name']}（{f['path']}）：{p}")
        elif root == 'component':
            for c in comps:
                for p, val in walk(c, rest.split('.'), c.get('id', '?')):
                    if empty(val):
                        say(f"缺 {f['name']}（{f['path']}）：{p}")
        else:
            for p, val in walk(doc, f['path'].split('.'), ''):
                if empty(val):
                    say(f"缺 {f['name']}（{f['path']}）：{p}")

    # enums
    for c in comps:
        st = (c.get('verdict') or {}).get('state')
        if st not in vocab['verdict']:
            say(f"{c.get('id')} 判定 {st!r} 不在 {list(vocab['verdict'])}")
        ids = [v.get('id') for v in c.get('versions') or []]
        if len(ids) != len(set(ids)):
            say(f"{c.get('id')} 版本编号重复")
        if 'original' not in ids:
            say(f"{c.get('id')} 没有 original 版本")
        for v in c.get('versions') or []:
            if v.get('origin') not in vocab['origin']:
                say(f"{c.get('id')}@{v.get('id')} 来源 {v.get('origin')!r} 不在 {list(vocab['origin'])}")
            if v.get('status') not in vocab['status']:
                say(f"{c.get('id')}@{v.get('id')} 状态 {v.get('status')!r} 不在 {list(vocab['status'])}")
            if v.get('status') == 'locked' and not v.get('lockReason'):
                say(f"{c.get('id')}@{v.get('id')} 锁定了但没写原因")
            if v.get('from') and v['from'] not in ids:
                say(f"{c.get('id')}@{v.get('id')} 改自的版本 {v['from']!r} 不存在")
            if v.get('origin') == 'fission' and not v.get('input'):
                say(f"{c.get('id')}@{v.get('id')} 是裂变版但没记输入")
    def bases(node, at):
        if isinstance(node, dict):
            for k, val in node.items():
                if k == 'basis' and isinstance(val, str) and val not in vocab['basis']:
                    say(f'{at} 依据 {val!r} 不在 {list(vocab["basis"])}')
                bases(val, f'{at}.{k}' if at else k)
        elif isinstance(node, list):
            for i, val in enumerate(node):
                bases(val, f'{at}[{i}]')
    bases(doc, '')
    film = doc.get('film') or {}
    if film.get('genre') and film['genre'] not in vocab['genre']:
        say(f"片型 {film['genre']!r} 不在词表里")
    if prep and (Path(prep) / 'meta.json').exists():
        measured = json.loads((Path(prep) / 'meta.json').read_text(encoding='utf-8')).get('seconds')
        if measured and abs(measured - seconds) > 0.1:
            say(f'时长 {seconds} 和 prep 实测 {measured} 差了超过 0.1 秒')
    if prep and (Path(prep) / 'shots.json').exists():
        ps = json.loads((Path(prep) / 'shots.json').read_text(encoding='utf-8')).get('shots') or []
        mine = [(s.get('id'), s.get('start'), s.get('end')) for s in doc.get('shots') or []]
        theirs = [(s['id'], s['start'], s['end']) for s in ps]
        if len(mine) != len(theirs) or any(a[0] != b[0] or abs((a[1] or 0) - b[1]) > EPS or abs((a[2] or 0) - b[2]) > EPS
                                           for a, b in zip(mine, theirs)):
            say('镜头和 prep/shots.json 对不上；改了切点就用 media.mjs prep --cuts 重出，编号和帧跟着走')
    for t in texts(doc):
        if re.match(r'^(/|~/|[A-Za-z]:[\\/])', t):
            say(f'只用相对路径或链接：{t[:60]}')

    def comp(t):
        return (by_type.get(t) or [None])[0]

    def orig(t):
        c = comp(t)
        return next((v for v in (c or {}).get('versions') or [] if v.get('id') == 'original'), None) if c else None

    def span(where, a, b):
        if not isinstance(a, (int, float)) or not isinstance(b, (int, float)):
            say(f'{where} 起止不是数字')
        elif not (0 - EPS <= a < b <= seconds + EPS):
            say(f'{where} 起止 {a}–{b} 不在 0–{seconds} 之内或起不小于止')

    shot_ids = [s.get('id') for s in doc.get('shots') or []]
    if len(shot_ids) != len(set(shot_ids)):
        say('镜头编号重复')
    prev = 0.0
    for s in doc.get('shots') or []:
        span(f"镜头 {s.get('id')}", s.get('start'), s.get('end'))
        if isinstance(s.get('start'), (int, float)) and abs(s['start'] - prev) > EPS:
            say(f"镜头 {s.get('id')} 没接上上一镜：上一镜止于 {prev}，这一镜起于 {s['start']}")
        prev = s.get('end') if isinstance(s.get('end'), (int, float)) else prev
    if doc.get('shots') and abs(prev - seconds) > EPS:
        say(f'最后一镜止于 {prev}，片长 {seconds}，没有铺满')
    if base:
        for s in doc.get('shots') or []:
            for k, rel in (s.get('frames') or {}).items():
                if not (Path(base) / rel).exists():
                    say(f"镜头 {s.get('id')} 的 {k} 帧找不到：{rel}")
    if 'speakers' in doc:
        say('讲话人写在文案组件里（copy 原片版的 speakers），不写在顶层')
    speakers = [s.get('id') for s in (orig('copy') or {}).get('speakers') or []]
    films = doc.get('film') or {}
    why = films.get('why')
    if not isinstance(why, list) or not 1 <= len(why) <= 3 or not all(isinstance(w, str) and w.strip() for w in why):
        say('film.why 要写成 1–3 条的列表')
    if base:
        paths = [('原片', films.get('source'))] + [(f"镜头 {s.get('id')} 的 {k} 帧", rel) for s in doc.get('shots') or []
                                                 for k, rel in (s.get('frames') or {}).items()]
        for c in by_type.get('hook', []):
            paths += [(f"{c['id']}@{v.get('id')} 钩子首帧", v.get('frame')) for v in c.get('versions') or []]
        for c in by_type.get('blueprint', []):
            paths += [(f"{c['id']}@{v.get('id')} 拍 {b.get('id')} 线稿", b.get('sketch')) for v in c.get('versions') or []
                      for b in v.get('beats') or [] if b.get('sketch')]
        for what, rel in paths:
            if isinstance(rel, str) and rel and not re.match(r'^[a-z]+://', rel) and not (Path(base) / rel).exists():
                say(f'{what}找不到：{rel}')

    copy = orig('copy') or {}
    line_ids = [l.get('id') for l in copy.get('lines') or []]
    rhetoric = set(FIELDS['vocab'].get('rhetoric') or [])
    proposed = ' '.join(doc.get('rulesProposed') or [])
    for c in by_type.get('copy', []):
        for v in c.get('versions') or []:
            vs = [s.get('id') for s in v.get('speakers') or []] or speakers
            for l in v.get('lines') or []:
                for r in l.get('rhetoric') or []:
                    if rhetoric and r not in rhetoric and r not in proposed:
                        say(f"{c['id']}@{v['id']} 句 {l.get('id')} 的修辞「{r}」不在词表里，也没写进 rulesProposed")
                where = f"{c['id']}@{v['id']} 句 {l.get('id')}"
                if v.get('id') == 'original':
                    span(where, l.get('start'), l.get('end'))
                elif l.get('id') not in line_ids:
                    say(f'{where} 在原片版里没有同编号的句子')
                txt = l.get('text') or ''
                if txt.count('[') != txt.count(']') or SLOT.sub('', txt).count('|'):
                    say(f'{where} 槽位写法坏了：{txt}')
                if l.get('speaker') not in vs:
                    say(f"{where} 讲话人 {l.get('speaker')!r} 不在 speakers 里")
                if l.get('channel') not in vocab['channel']:
                    say(f"{where} 声道 {l.get('channel')!r} 不在 {list(vocab['channel'])}")

    if prep and (Path(prep) / 'lines.json').exists():
        pl = json.loads((Path(prep) / 'lines.json').read_text(encoding='utf-8')).get('lines') or []
        gapped = ' '.join(g.get('where') or '' for g in doc.get('gaps') or [])
        mine = copy.get('lines') or []
        if pl and len(mine) != len(pl) and 'd1/copy' not in gapped and '/copy' not in gapped:
            say(f'原片版 {len(mine)} 句，prep/lines.json {len(pl)} 句；增删句子要写进 gaps')
        for l, t in zip(mine, pl):
            if '#' + str(l.get('id')) in gapped:
                continue
            if abs((l.get('start') or 0) - t['start']) > 0.3 or abs((l.get('end') or 0) - t['end']) > 0.3:
                say(f"句 {l.get('id')} 的时间和 prep/lines.json 差了超过 0.3 秒；有意改的写进 gaps（where 写 <组件>#{l.get('id')}）")
            elif norm(l.get('text')) != norm(t.get('text')):
                say(f"句 {l.get('id')} 的原文和 prep/lines.json 不一样；按画面字幕改的写进 gaps（where 写 <组件>#{l.get('id')}）")

    bp = orig('blueprint') or {}
    beat_ids = [b.get('id') for b in bp.get('beats') or []]
    for c in by_type.get('blueprint', []):
        for v in c.get('versions') or []:
            beats = v.get('beats') or []
            hooks = sum(1 for b in beats if b.get('hook'))
            if hooks > 1:
                say(f"{c['id']}@{v['id']} 有不止一拍标了钩子")
            elif hooks == 0 and v.get('id') == 'original':
                say(f"{c['id']}@original 没有一拍标了钩子")
            pat = (v.get('card') or {}).get('pattern')
            if pat and pat not in vocab['pattern']:
                say(f"{c['id']}@{v['id']} 蓝图套路 {pat!r} 不在 {vocab['pattern']}")
            last = -1
            for b in beats:
                where = f"{c['id']}@{v['id']} 拍 {b.get('id')}"
                if v.get('id') == 'original':
                    span(where, b.get('start'), b.get('end'))
                    want_start = 0.0 if last < 0 else last
                    if isinstance(b.get('start'), (int, float)) and abs(b['start'] - want_start) > EPS:
                        say(f'{where} 起于 {b["start"]}，应接上一拍的 {want_start}：拍首尾相接、铺满全片，空隙归前一拍')
                    last = b.get('end') if isinstance(b.get('end'), (int, float)) else last
                for lid in b.get('lines') or []:
                    if lid not in line_ids:
                        say(f'{where} 引用的句子 {lid} 不存在')
                for sid in b.get('shots') or []:
                    if sid not in shot_ids:
                        say(f'{where} 引用的镜头 {sid} 不存在')
                if v.get('id') == 'original' and isinstance(b.get('start'), (int, float)) and isinstance(b.get('end'), (int, float)):
                    want = [s['id'] for s in doc.get('shots') or [] if min(s['end'], b['end']) - max(s['start'], b['start']) > EPS]
                    if b.get('shots') and sorted(b['shots']) != sorted(want):
                        say(f'{where} 对应镜头应按时间重叠算出 {want}，现在是 {b["shots"]}')
    if bp.get('beats') and isinstance(bp['beats'][-1].get('end'), (int, float)) and abs(bp['beats'][-1]['end'] - seconds) > EPS:
        say(f"最后一拍止于 {bp['beats'][-1]['end']}，片长 {seconds}，拍要铺满全片")
    hook_beat = next((b for b in bp.get('beats') or [] if b.get('hook')), None)
    hv = orig('hook') or {}
    if hook_beat and isinstance(hv.get('start'), (int, float)) and isinstance(hv.get('end'), (int, float)) and (
            abs(hv['start'] - hook_beat.get('start', 0)) > EPS or abs(hv['end'] - hook_beat.get('end', 0)) > EPS):
        say(f"钩子窗口 {hv['start']}–{hv['end']} 和标了钩子的那一拍 {hook_beat.get('start')}–{hook_beat.get('end')} 对不上")
    for l in copy.get('lines') or []:
        if l.get('beat') not in beat_ids:
            say(f"句 {l.get('id')} 归到的拍 {l.get('beat')!r} 不存在")

    for c in by_type.get('hook', []):
        for v in c.get('versions') or []:
            span(f"{c['id']}@{v['id']} 钩子窗口", v.get('start'), v.get('end'))
            names = [ch.get('name') for ch in v.get('channels') or []]
            for n in names:
                if n not in vocab['hookChannel']:
                    say(f"{c['id']}@{v['id']} 钩子通道 {n!r} 不在 {vocab['hookChannel']}")
            for need in vocab['hookChannel']:
                if need not in names:
                    say(f"{c['id']}@{v['id']} 少了钩子通道「{need}」；没有就写明没有和为什么")

    vis = orig('visual') or {}
    seen = {}
    for st in vis.get('styles') or []:
        if st.get('form') not in vocab['form']:
            say(f"画风 {st.get('name')} 的形式 {st.get('form')!r} 不在 {list(vocab['form'])}")
        for ty in st.get('types') or []:
            if ty.get('shoot') not in vocab['shoot']:
                say(f"镜头类型 {ty.get('name')} 的拍法 {ty.get('shoot')!r} 不在 {list(vocab['shoot'])}")
            f = ty.get('formula') or {}
            for sec in vocab['sevenParts']:
                if empty(f.get(sec)):
                    say(f"画面 {st.get('name')} › {ty.get('name')} 的出图公式缺「{sec}」")
            for sid in ty.get('shots') or []:
                if sid not in shot_ids:
                    say(f"画面 {ty.get('name')} 引用的镜头 {sid} 不存在")
                seen.setdefault(sid, []).append(ty.get('name'))
            if ty.get('example') not in (ty.get('shots') or []):
                say(f"画面 {ty.get('name')} 的代表镜头 {ty.get('example')!r} 不在它自己的镜头里")
    for sid in shot_ids:
        if sid not in seen:
            say(f'镜头 {sid} 没归到任何镜头类型')
        elif len(seen[sid]) > 1:
            say(f'镜头 {sid} 归到了不止一类：{seen[sid]}')

    st = orig('setting') or {}
    for kind in ('people', 'places', 'products'):
        for it in st.get(kind) or []:
            for sid in it.get('shots') or []:
                if sid not in shot_ids:
                    say(f"设定 {it.get('name')} 引用的镜头 {sid} 不存在")
            if it.get('speaker') and it['speaker'] not in speakers:
                say(f"设定 {it.get('name')} 指向的讲话人 {it['speaker']!r} 不存在")

    po = orig('post') or {}
    rh = po.get('rhythm') or {}
    n = len(doc.get('shots') or [])
    if n and rh.get('shots') != n:
        say(f"后期节奏写 {rh.get('shots')} 镜，实际 {n} 镜")
    if n and isinstance(rh.get('avg'), (int, float)) and abs(rh['avg'] - seconds / n) > 0.15:
        say(f"后期节奏的平均镜头长 {rh['avg']} 和 片长÷镜数 {seconds / n:.2f} 对不上")
    for o in po.get('overlays') or []:
        span(f"后期叠加「{o.get('text')}」", o.get('start'), o.get('end'))
        if o.get('kind') not in vocab['overlay']:
            say(f"后期叠加种类 {o.get('kind')!r} 不在 {vocab['overlay']}")

    known = {c.get('id') for c in comps}
    for c in comps:
        for r in c.get('relations') or []:
            target = (r.get('to') or '').split('#')[0].split('@')[0]
            if target not in known:
                say(f"{c.get('id')} 的关联指向不存在的组件 {r.get('to')!r}")
            if r.get('kind') not in vocab['relation']:
                say(f"{c.get('id')} 的关联种类 {r.get('kind')!r} 不在 {list(vocab['relation'])}")
    for n in doc.get('annotations') or []:
        if n.get('component') not in known:
            say(f"评论指向不存在的组件 {n.get('component')!r}")
    for g in doc.get('gaps') or []:
        target = (g.get('where') or '').split('#')[0]
        if target not in known and target not in shot_ids and target != 'film':
            say(f"缺口指向不存在的地方 {g.get('where')!r}")

    for t in texts({k: v for k, v in doc.items() if k != 'rules'}):
        if PLACEHOLDER.search(t):
            say(f'值里留了占位词：{t[:60]}')
    return err


def table():
    rows = ['| 字段 | 名字 | 意思 | 怎么判对错 | 例子 | 谁读 | 显示 | 必填 | 出处 |', '|---|---|---|---|---|---|---|---|---|']
    show = FIELDS['show']
    for f in FIELDS['fields']:
        cells = [f"`{f['path']}`", f['name'], f['def'], f.get('judge', ''), f.get('example', ''), f.get('reader', ''),
                 show.get(f.get('show'), f.get('show', '')), '是' if f.get('required') else '', f.get('from', '')]
        rows.append('| ' + ' | '.join(str(c).replace('|', '\\|').replace('\n', ' ') for c in cells) + ' |')
    return '\n'.join(rows)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('sheet', nargs='?')
    ap.add_argument('--prep', help='prep folder, to check that frame paths exist')
    ap.add_argument('--table', action='store_true')
    a = ap.parse_args()
    if a.table:
        print(table())
        return 0
    if not a.sheet:
        ap.error('give a reverse.json, or --table')
    sheet = Path(a.sheet)
    problems = check(json.loads(sheet.read_text(encoding='utf-8')), a.prep, sheet.parent)
    for p in problems:
        print(p)
    print('ok' if not problems else f'{len(problems)} 处问题')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
