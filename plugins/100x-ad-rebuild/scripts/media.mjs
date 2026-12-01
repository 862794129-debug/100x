#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync, copyFileSync, statSync, mkdtempSync, rmSync, readdirSync, realpathSync } from 'node:fs';
import { dirname, join, resolve, basename, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const FFPROBE = process.env.FFPROBE || 'ffprobe';
const SCDET = 10, SCDET_MID = 5, SCDET_LOW = 3;
const MIN_SHOT = 0.4, LONG_SHOT = 3.0;
const SHEET_RATE = 2, SHEET_COLS = 8, SHEET_ROWS = 2, TILE_W = 240;
const ENCODE = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-map_metadata', '-1', '-metadata', 'encoder=', '-fflags', '+bitexact'];
const AAC = ['-c:a', 'aac', '-b:a', '192k'];

class UsageError extends Error {}

function run(bin, args, { allowFail = false } = {}) {
  const r = spawnSync(bin, args, { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.error?.code === 'ENOENT') throw new UsageError(`找不到 ${bin}：请先安装 ffmpeg（含 ffprobe），或用环境变量 FFMPEG、FFPROBE 指定路径。`);
  if (r.status !== 0 && !allowFail) throw new UsageError(`${basename(bin)} 失败：${(r.stderr || '').trim().split('\n').slice(-3).join(' | ')}`);
  return r;
}

const ff = (args, opts) => run(FFMPEG, ['-hide_banner', '-v', 'error', '-nostdin', '-y', ...args], opts);
const round3 = (n) => Math.round(n * 1000) / 1000;
const out = (value) => console.log(JSON.stringify(value));
const ensureDir = (p) => mkdirSync(p, { recursive: true });

function flags(argv) {
  const pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) opt[key] = true; else { opt[key] = next; i++; }
    } else pos.push(a);
  }
  return { pos, opt };
}

function need(value, usage) {
  if (value === undefined || value === true || value === '') throw new UsageError(`用法：${usage}`);
  return value;
}

function seconds(value, name) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw new UsageError(`${name} 须是秒数，收到 ${value}`);
  return n;
}

export function probe(video) {
  if (!existsSync(video)) throw new UsageError(`文件不存在：${video}`);
  const info = JSON.parse(run(FFPROBE, ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', video]).stdout);
  const v = info.streams.find((s) => s.codec_type === 'video');
  const fpsOf = (s) => { const [n, d] = String(s || '0/1').split('/').map(Number); return d ? round3(n / d) : null; };
  return {
    file: resolve(video),
    seconds: round3(Number(info.format.duration)),
    width: v?.width ?? null,
    height: v?.height ?? null,
    fps: v ? fpsOf(v.avg_frame_rate) || fpsOf(v.r_frame_rate) : null,
    audio: info.streams.some((s) => s.codec_type === 'audio'),
    video: Boolean(v),
    bytes: Number(info.format.size) || statSync(video).size,
  };
}

export function check() {
  const version = run(FFMPEG, ['-hide_banner', '-version']).stdout.split('\n')[0];
  run(FFPROBE, ['-version']);
  const filters = run(FFMPEG, ['-hide_banner', '-filters']).stdout;
  const has = (name) => new RegExp(`\\s${name}\\s`).test(filters);
  return { ffmpeg: version, scdet: has('scdet'), subtitles: has('subtitles'), drawtext: has('drawtext'), tile: has('tile'), hstack: has('hstack') };
}

export function scdet(video, threshold) {
  const r = ff(['-i', video, '-vf', `scale=180:-2,scdet=threshold=${threshold},metadata=print:file=-`, '-an', '-f', 'null', '-']);
  return [...(r.stdout + r.stderr).matchAll(/lavfi\.scd\.time=([\d.]+)/g)].map((m) => Number(m[1])).sort((a, b) => a - b);
}

export function shotsFromCuts(cuts, total, minShot = MIN_SHOT) {
  const kept = [];
  for (const c of [...cuts].sort((a, b) => a - b)) {
    if (c < minShot || c > total - minShot) continue;
    if (kept.length && c - kept[kept.length - 1] < minShot) continue;
    kept.push(c);
  }
  const edges = [0, ...kept, round3(total)];
  return edges.slice(1).map((end, i) => ({ id: `V${String(i + 1).padStart(3, '0')}`, start: round3(edges[i]), end: round3(end) }));
}

export function dissolveCuts(shots, low, mid, { gap = 0.2, margin = 0.6, minHits = 2 } = {}) {
  const runs = [];
  let cur = [];
  for (const c of low) {
    if (cur.length && c - cur[cur.length - 1] > gap) { runs.push(cur); cur = []; }
    cur.push(c);
  }
  if (cur.length) runs.push(cur);
  const dissolves = runs.filter((r) => r.length >= minHits);
  const lone = mid.filter((c) => !dissolves.some((r) => r[0] - gap <= c && c <= r[r.length - 1] + gap));
  const marks = [...new Set([...dissolves.map((r) => round3(r[r.length - 1])), ...lone.map(round3)])].sort((a, b) => a - b);
  const found = [];
  for (const s of shots) {
    if (s.end - s.start < LONG_SHOT) continue;
    for (const m of marks) {
      if (m < s.start + margin || m > s.end - margin) continue;
      if (!found.length || m - found[found.length - 1] >= MIN_SHOT) found.push(m);
    }
  }
  return found;
}

export function still(video, t, path) {
  ensureDir(dirname(path));
  const at = (x) => ff(['-ss', Math.max(0, x).toFixed(3), '-i', video, '-frames:v', '1', '-q:v', '3', path], { allowFail: true }).status === 0 && existsSync(path);
  if (at(t) || at(t - 0.25) || at(t - 1)) return path;
  throw new UsageError(`${t.toFixed(2)} 秒抽不出帧：${video}`);
}

function label(text) {
  return `drawtext=text='${text}':x=4:y=h-th-4:fontsize=16:fontcolor=white:box=1:boxcolor=black@0.65:boxborderw=3`;
}

export function sheets(video, dir, { from = 0, to = null, every = 1 / SHEET_RATE, prefix = 'sheet', rel = '' } = {}) {
  const meta = probe(video);
  const end = Math.min(to ?? meta.seconds, meta.seconds);
  ensureDir(dir);
  const per = SHEET_COLS * SHEET_ROWS;
  const pattern = join(dir, `${prefix}-%02d.jpg`);
  const base = ['-ss', String(from), '-to', String(end), '-copyts', '-i', video];
  const chain = (withLabel) => [`fps=1/${every}:start_time=${from}`, `scale=${TILE_W}:-2`, ...(withLabel ? [label('%{pts\\:hms}')] : []), `tile=${SHEET_COLS}x${SHEET_ROWS}:padding=2:color=white`].join(',');
  let labelled = true;
  const tried = ff([...base, '-vf', chain(true), '-q:v', '4', '-fps_mode', 'passthrough', pattern], { allowFail: true });
  if (tried.status !== 0) { labelled = false; ff([...base, '-vf', chain(false), '-q:v', '4', '-fps_mode', 'passthrough', pattern]); }
  const files = readdirSync(dir).filter((f) => f.startsWith(prefix + '-') && f.endsWith('.jpg')).sort();
  const span = per * every;
  return files.map((f, k) => ({ file: (rel ? rel + '/' : '') + f, from: round3(from + k * span), to: round3(Math.min(end, from + (k + 1) * span)), every, labelled }));
}

function srtTime(s) {
  const parts = s.replace(',', '.').split(':').map(Number);
  while (parts.length < 3) parts.unshift(0);
  return round3(parts[0] * 3600 + parts[1] * 60 + parts[2]);
}

export function readTranscript(path) {
  const text = readFileSync(path, 'utf8');
  if (/\.(srt|vtt)$/i.test(path)) {
    return text.replace(/\r/g, '').split(/\n\s*\n/).flatMap((block) => {
      const rows = block.split('\n').map((l) => l.trim()).filter(Boolean);
      const i = rows.findIndex((l) => l.includes('-->'));
      if (i < 0) return [];
      const m = rows[i].match(/([\d:,.]+)\s*-->\s*([\d:,.]+)/);
      return [{ start: srtTime(m[1]), end: srtTime(m[2]), text: rows.slice(i + 1).join(' ') }];
    });
  }
  const raw = JSON.parse(text);
  const data = raw.result && !Array.isArray(raw) ? raw.result : raw;
  const rows = Array.isArray(data) ? data : (data.lines || data.segments || []);
  return rows.map((r) => ({ start: Number(r.start ?? r.start_seconds), end: Number(r.end ?? r.end_seconds), text: String(r.text).trim(), ...(r.zh ? { zh: r.zh } : {}) }));
}

export function prep(video, sheetDir, { cuts = null, transcript = null } = {}) {
  const dir = join(sheetDir, 'prep');
  ensureDir(join(dir, 'frames'));
  ensureDir(join(dir, 'sheets'));
  const meta = probe(video);
  if (!meta.video) throw new UsageError('这个文件没有画面。');
  let hard, soft = [], shots;
  if (cuts) {
    hard = cuts;
    shots = shotsFromCuts(hard, meta.seconds, 0);
  } else {
    hard = scdet(video, SCDET);
    shots = shotsFromCuts(hard, meta.seconds);
    soft = dissolveCuts(shots, scdet(video, SCDET_LOW), scdet(video, SCDET_MID));
    if (soft.length) shots = shotsFromCuts([...hard, ...soft], meta.seconds);
  }
  for (const s of shots) {
    const span = s.end - s.start;
    s.seconds = round3(span);
    const times = { first: s.start + Math.min(0.04, span / 4), mid: s.start + span / 2, last: Math.max(s.start, s.end - 0.08) };
    s.frames = {};
    for (const [k, t] of Object.entries(times)) {
      const name = `${s.id}-${k}.jpg`;
      still(video, t, join(dir, 'frames', name));
      s.frames[k] = `prep/frames/${name}`;
    }
  }
  for (const f of readdirSync(join(dir, 'sheets'))) if (f.endsWith('.jpg')) rmSync(join(dir, 'sheets', f));
  meta.sheets = sheets(video, join(dir, 'sheets'), { rel: 'prep/sheets' });
  if (meta.audio) ff(['-i', video, '-vn', '-ac', '1', '-ar', '16000', join(dir, 'audio.wav')]);
  writeFileSync(join(dir, 'meta.json'), JSON.stringify(meta, null, 2));
  const cutInfo = cuts ? { given: hard } : { scdet: SCDET, scdet_mid: SCDET_MID, scdet_low: SCDET_LOW, min_shot: MIN_SHOT, soft_cuts: soft };
  writeFileSync(join(dir, 'shots.json'), JSON.stringify({ cuts: cutInfo, shots }, null, 2));
  if (transcript) writeFileSync(join(dir, 'lines.json'), JSON.stringify({ lines: readTranscript(transcript) }, null, 2));
  return { seconds: meta.seconds, shots: shots.length, soft_cuts: soft, sheets: meta.sheets.length, audio: meta.audio, lines: Boolean(transcript) };
}

export function cut(video, start, end, target, { audio = true, minSeconds = 0 } = {}) {
  const meta = probe(video);
  let a = start, b = Math.min(end, meta.seconds);
  if (b <= a) throw new UsageError('结束时间要晚于开始时间。');
  if (b - a < minSeconds) {
    const grow = (minSeconds - (b - a)) / 2;
    a = Math.max(0, a - grow);
    b = Math.min(meta.seconds, a + minSeconds);
    a = Math.max(0, b - minSeconds);
  }
  ensureDir(dirname(target));
  ff(['-ss', a.toFixed(3), '-i', video, '-t', (b - a).toFixed(3), ...(audio && meta.audio ? AAC : ['-an']), ...ENCODE, target]);
  return { file: resolve(target), start: round3(a), end: round3(b), seconds: probe(target).seconds };
}

export function fit(clip, target, outPath, { skip = 0 } = {}) {
  const meta = probe(clip);
  const have = meta.seconds - skip;
  if (have <= 0) throw new UsageError('片段比要跳过的还短。');
  let speed = 1;
  if (have < target) {
    speed = have / target;
    if (speed < 0.8) throw new UsageError(`片段只有 ${round3(have)} 秒，要放慢到 ${round3(speed)} 倍才够 ${target} 秒，超出 0.8 倍下限：重新生成一段更长的。`);
  }
  ensureDir(dirname(outPath));
  const vf = speed === 1 ? `trim=start=${skip}:duration=${target},setpts=PTS-STARTPTS` : `trim=start=${skip},setpts=(PTS-STARTPTS)/${speed}`;
  ff(['-i', clip, '-vf', vf, '-an', '-t', target.toFixed(3), ...ENCODE, outPath]);
  return { file: resolve(outPath), seconds: probe(outPath).seconds, speed: round3(speed) };
}

export function place(original, plan, target) {
  const meta = probe(original);
  const segs = [...(plan.segments || [])].map((s) => ({ ...s, start: Number(s.start), end: Number(s.end) })).sort((a, b) => a.start - b.start);
  segs.forEach((s, i) => {
    if (!(s.end > s.start)) throw new UsageError(`第 ${i + 1} 段的起止不对。`);
    if (i && s.start < segs[i - 1].end - 1e-3) throw new UsageError(`第 ${i} 段和第 ${i + 1} 段重叠。`);
    if (s.end > meta.seconds + 0.05) throw new UsageError(`第 ${i + 1} 段超出原片长度 ${meta.seconds} 秒。`);
    const have = probe(s.clip).seconds;
    if (have < s.end - s.start - 0.05) throw new UsageError(`第 ${i + 1} 段的片子只有 ${have} 秒，不够 ${round3(s.end - s.start)} 秒：先用 fit 调到这个长度。`);
  });
  const W = meta.width, H = meta.height, F = meta.fps || 30;
  const inputs = ['-i', original, ...segs.flatMap((s) => ['-i', s.clip])];
  const audioIn = plan.audio && plan.audio !== 'original' ? segs.length + 1 : 0;
  if (audioIn) inputs.push('-i', plan.audio);
  const norm = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${F},setsar=1,format=yuv420p`;
  const parts = [`[0:v]${norm}[b0]`];
  segs.forEach((s, i) => {
    parts.push(`[${i + 1}:v]${norm},tpad=stop_mode=clone:stop_duration=0.2,trim=duration=${round3(s.end - s.start + 0.2)},setpts=PTS-STARTPTS+${s.start}/TB[s${i}]`);
    parts.push(`[b${i}][s${i}]overlay=enable='between(t,${s.start},${s.end})':eof_action=pass[b${i + 1}]`);
  });
  parts.push(`[b${segs.length}]null[v]`);
  const hasAudio = audioIn ? true : meta.audio;
  ensureDir(dirname(target));
  ff([...inputs, '-filter_complex', parts.join(';'), '-map', '[v]', ...(hasAudio ? ['-map', `${audioIn}:a:0`, ...AAC] : []), '-t', String(meta.seconds), ...ENCODE, target]);
  return { file: resolve(target), seconds: probe(target).seconds, replaced: segs.length };
}

export function pair(left, right, target, { labels = ['原片', '新版'] } = {}) {
  const a = probe(left);
  const H = Math.min(960, a.height || 960);
  const graph = (tag) => `[0:v]scale=-2:${H},setsar=1${tag(labels[0])}[l];[1:v]scale=-2:${H},setsar=1${tag(labels[1])}[r];[l][r]hstack=inputs=2:shortest=1[v]`;
  const args = (g) => ['-i', left, '-i', right, '-filter_complex', g, '-map', '[v]', ...(a.audio ? ['-map', '0:a:0', ...AAC] : []), '-t', String(a.seconds), ...ENCODE, target];
  ensureDir(dirname(target));
  if (ff(args(graph((t) => `,${label(t)}`)), { allowFail: true }).status !== 0) ff(args(graph(() => '')));
  return { file: resolve(target), seconds: probe(target).seconds };
}

export function pairSheet(videos, target, { n = 6, at = null } = {}) {
  const metas = videos.map(probe);
  const len = Math.min(...metas.map((m) => m.seconds));
  const times = at || Array.from({ length: n }, (_, i) => round3(((i + 0.5) * len) / n));
  const work = mkdtempSync(join(tmpdir(), 'pairsheet-'));
  try {
    const rows = videos.map((v, r) => times.map((t, c) => still(v, Math.min(t, metas[r].seconds - 0.05), join(work, `r${r}c${c}.jpg`))));
    const flat = rows.flat();
    const cols = times.length;
    const ch = 400, cw = 2 * Math.round((ch * (metas[0].width || 9)) / (metas[0].height || 16) / 2);
    const cell = `scale=${cw}:${ch}:force_original_aspect_ratio=decrease,pad=${cw + 4}:${ch + 4}:(ow-iw)/2:(oh-ih)/2:white,setsar=1`;
    const cells = flat.map((_, i) => `[${i}:v]${cell}[c${i}]`);
    const rowGraph = rows.map((_, r) => (cols > 1 ? `${Array.from({ length: cols }, (_, c) => `[c${r * cols + c}]`).join('')}hstack=inputs=${cols}[r${r}]` : `[c${r}]null[r${r}]`));
    const all = rows.length > 1 ? `${rows.map((_, r) => `[r${r}]`).join('')}vstack=inputs=${rows.length}[out]` : '[r0]null[out]';
    ensureDir(dirname(target));
    ff([...flat.flatMap((f) => ['-i', f]), '-filter_complex', [...cells, ...rowGraph, all].join(';'), '-map', '[out]', '-frames:v', '1', '-q:v', '3', target]);
    return { file: resolve(target), rows: videos.length, times };
  } finally { rmSync(work, { recursive: true, force: true }); }
}

function filterPath(p) {
  return resolve(p).replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
}

export function burn(video, subs, target, { style = null } = {}) {
  if (!check().subtitles) throw new UsageError('这台电脑的 ffmpeg 没带 libass，烧不了字幕：换一个带 libass 的 ffmpeg。');
  const meta = probe(video);
  const force = style ? `:force_style='${style.replace(/'/g, '')}'` : '';
  ensureDir(dirname(target));
  ff(['-i', video, '-vf', `subtitles='${filterPath(subs)}'${force}`, ...(meta.audio ? ['-map', '0:v:0', '-map', '0:a:0', '-c:a', 'copy'] : []), ...ENCODE, target]);
  return { file: resolve(target), seconds: probe(target).seconds };
}

export function mix(video, audio, target, { originalDb = null } = {}) {
  const meta = probe(video);
  ensureDir(dirname(target));
  if (originalDb === null || !meta.audio) {
    ff(['-i', video, '-i', audio, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', ...AAC, '-t', String(meta.seconds), '-map_metadata', '-1', '-movflags', '+faststart', target]);
  } else {
    const graph = `[0:a]volume=${originalDb}dB[o];[1:a]volume=0dB[n];[o][n]amix=inputs=2:duration=first:normalize=0[a]`;
    ff(['-i', video, '-i', audio, '-filter_complex', graph, '-map', '0:v:0', '-map', '[a]', '-c:v', 'copy', ...AAC, '-map_metadata', '-1', '-movflags', '+faststart', target]);
  }
  return { file: resolve(target), seconds: probe(target).seconds };
}

export function concat(target, clips) {
  if (clips.length < 2) throw new UsageError('至少要两段。');
  const metas = clips.map(probe);
  const W = metas[0].width, H = metas[0].height, F = metas[0].fps || 30;
  const withAudio = metas.every((m) => m.audio);
  const parts = clips.map((_, i) => `[${i}:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${F},setsar=1,format=yuv420p[v${i}]`);
  const join_ = clips.map((_, i) => `[v${i}]${withAudio ? `[${i}:a]` : ''}`).join('');
  ensureDir(dirname(target));
  ff([...clips.flatMap((c) => ['-i', c]), '-filter_complex', `${parts.join(';')};${join_}concat=n=${clips.length}:v=1:a=${withAudio ? 1 : 0}${withAudio ? '[v][a]' : '[v]'}`, '-map', '[v]', ...(withAudio ? ['-map', '[a]', ...AAC] : []), ...ENCODE, target]);
  return { file: resolve(target), seconds: probe(target).seconds };
}

export function shrink(input, target, { maxMb = 19 } = {}) {
  const meta = probe(input);
  if (meta.bytes <= maxMb * 1048576) { strip(input, target); return { file: resolve(target), bytes: statSync(target).size, shrunk: false }; }
  const long = Math.max(meta.width || 0, meta.height || 0);
  ensureDir(dirname(target));
  let factor = 0.92;
  for (let attempt = 0; attempt < 3; attempt++) {
    const audioKbps = meta.audio ? 96 : 0;
    const videoKbps = Math.max(120, Math.floor((maxMb * 8 * 1024 * factor) / meta.seconds - audioKbps));
    const edge = videoKbps < 700 ? 720 : 1280;
    const scale = long > edge ? (meta.width >= meta.height ? `scale=${edge}:-2` : `scale=-2:${edge}`) : 'null';
    ff(['-i', input, '-vf', scale, '-c:v', 'libx264', '-preset', 'medium', '-b:v', `${videoKbps}k`, '-maxrate', `${Math.round(videoKbps * 1.2)}k`, '-bufsize', `${videoKbps * 2}k`, '-pix_fmt', 'yuv420p', ...(meta.audio ? ['-c:a', 'aac', '-b:a', `${audioKbps}k`] : ['-an']), '-map_metadata', '-1', '-movflags', '+faststart', target]);
    const bytes = statSync(target).size;
    if (bytes <= maxMb * 1048576) return { file: resolve(target), bytes, shrunk: true, video_kbps: videoKbps, long_edge: Math.min(long, edge) };
    factor *= 0.8;
  }
  throw new UsageError(`压了三次还超过 ${maxMb} MB：先剪短再传。`);
}

export function strip(input, target) {
  ensureDir(dirname(target));
  const ext = extname(target).toLowerCase();
  if (['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
    const keep = ext === '.png' ? ['-c:v', 'png'] : ext === '.webp' ? ['-c:v', 'libwebp', '-lossless', '1'] : ['-q:v', '2'];
    ff(['-i', input, '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:v', '+bitexact', ...keep, '-frames:v', '1', target]);
  } else {
    ff(['-i', input, '-map', '0', '-c', 'copy', '-map_metadata', '-1', '-map_chapters', '-1', '-metadata', 'encoder=', '-fflags', '+bitexact', '-movflags', '+faststart', target]);
  }
  return { file: resolve(target) };
}

export async function fetchTo(url, target) {
  if (existsSync(target)) throw new UsageError(`已有同名文件，换一个文件名：${target}`);
  ensureDir(dirname(target));
  const raw = target + '.download' + extname(target);
  if (url.startsWith('file://')) copyFileSync(fileURLToPath(url), raw);
  else {
    const u = new URL(url);
    if (u.protocol !== 'https:') throw new UsageError('只下载 https 链接。');
    const r = await fetch(u, { redirect: 'follow', signal: AbortSignal.timeout(300000) });
    if (!r.ok) throw new UsageError(`下载失败 ${r.status}：链接可能过期了，回到通道重新查一次任务拿新链接。`);
    writeFileSync(raw, Buffer.from(await r.arrayBuffer()));
  }
  try { strip(raw, target); } catch (e) { rmSync(target, { force: true }); throw new UsageError(`下载到了，但去不掉文件里的元数据，没有保存：${e.message}`); } finally { rmSync(raw, { force: true }); }
  return { file: resolve(target), bytes: statSync(target).size };
}

const HELP = `用法（每条成功时打印一行 JSON）：
  check                                   看本机 ffmpeg 能做哪些事
  probe <视频>                            时长、尺寸、帧率、有没有声音
  prep <视频> <单子目录> [--cuts 秒,秒] [--transcript 文件]
                                          切镜、每镜三帧、带时间的联系表、16k 音轨，写进 <单子目录>/prep/
  frames <视频> <输出目录> <秒,秒,...>     按时间抽帧
  sheet <视频> <输出目录> [--from 秒] [--to 秒] [--every 0.5]
                                          联系表：每格一帧，标时间
  cut <视频> <起> <止> <输出> [--min 秒] [--mute]
                                          剪一段（精确到帧，重新编码）；--min 不够长时向两边补整
  fit <片段> <秒数> <输出> [--skip 秒]     把生成的片段调到指定长度：长了剪掉，短了最多放慢到 0.8 倍
  place <原片> <计划.json> <输出>          按计划把原片的几段画面换成新片段，声音用原片（或计划里的 audio）
  pair <原片段> <新片段> <输出>            左右对照，带原声
  pairsheet <输出.jpg> <视频1> <视频2> [...] [--n 6]
                                          几条片在同样时刻的帧，一条一行
  burn <视频> <字幕.srt|.ass> <输出> [--style "FontName=Arial,FontSize=18"]
  mix <视频> <音频> <输出> [--original-db -18]
                                          换声音；给了 --original-db 就把原声压低后和新音频混在一起
  concat <输出> <片段1> <片段2> ...        首尾拼接
  shrink <输入> <输出> [--max-mb 19]       压到指定大小以内（上传有大小上限时用），顺带去掉元数据
  strip <输入> <输出>                      去掉文件里的元数据（编码器、注释、来源标记）
  fetch <链接> <输出>                      下载生成结果（https 或 file://），存盘时去掉元数据`;

async function main(argv) {
  const [cmd, ...rest] = argv;
  const { pos, opt } = flags(rest);
  switch (cmd) {
    case 'check': return check();
    case 'probe': return probe(need(pos[0], 'probe <视频>'));
    case 'prep': return prep(need(pos[0], 'prep <视频> <单子目录>'), need(pos[1], 'prep <视频> <单子目录>'), { cuts: opt.cuts ? String(opt.cuts).split(',').filter(Boolean).map((c) => seconds(c, '切点')) : null, transcript: opt.transcript || null });
    case 'frames': {
      const [video, dir, list] = [need(pos[0], 'frames <视频> <输出目录> <秒,秒>'), need(pos[1], 'frames <视频> <输出目录> <秒,秒>'), need(pos[2], 'frames <视频> <输出目录> <秒,秒>')];
      return { frames: list.split(',').map((t) => still(video, seconds(t, '时间'), join(dir, `t${Number(t).toFixed(2)}.jpg`))) };
    }
    case 'sheet': return { sheets: sheets(need(pos[0], 'sheet <视频> <输出目录>'), need(pos[1], 'sheet <视频> <输出目录>'), { from: opt.from ? seconds(opt.from, '--from') : 0, to: opt.to ? seconds(opt.to, '--to') : null, every: opt.every ? seconds(opt.every, '--every') : 0.5 }) };
    case 'cut': return cut(need(pos[0], 'cut <视频> <起> <止> <输出>'), seconds(need(pos[1], 'cut <视频> <起> <止> <输出>'), '起'), seconds(need(pos[2], 'cut <视频> <起> <止> <输出>'), '止'), need(pos[3], 'cut <视频> <起> <止> <输出>'), { audio: !opt.mute, minSeconds: opt.min ? seconds(opt.min, '--min') : 0 });
    case 'fit': return fit(need(pos[0], 'fit <片段> <秒数> <输出>'), seconds(need(pos[1], 'fit <片段> <秒数> <输出>'), '秒数'), need(pos[2], 'fit <片段> <秒数> <输出>'), { skip: opt.skip ? seconds(opt.skip, '--skip') : 0 });
    case 'place': {
      const planPath = need(pos[1], 'place <原片> <计划.json> <输出>');
      const plan = JSON.parse(readFileSync(planPath, 'utf8'));
      const base = dirname(resolve(planPath));
      plan.segments = (plan.segments || []).map((s) => ({ ...s, clip: resolve(base, s.clip) }));
      if (plan.audio && plan.audio !== 'original') plan.audio = resolve(base, plan.audio);
      return place(need(pos[0], 'place <原片> <计划.json> <输出>'), plan, need(pos[2], 'place <原片> <计划.json> <输出>'));
    }
    case 'pair': return pair(need(pos[0], 'pair <原片段> <新片段> <输出>'), need(pos[1], 'pair <原片段> <新片段> <输出>'), need(pos[2], 'pair <原片段> <新片段> <输出>'));
    case 'pairsheet': {
      const [target, ...videos] = pos;
      if (!target || videos.length < 1) throw new UsageError('用法：pairsheet <输出.jpg> <视频1> <视频2> ...');
      return pairSheet(videos, target, { n: opt.n ? Number(opt.n) : 6 });
    }
    case 'burn': return burn(need(pos[0], 'burn <视频> <字幕> <输出>'), need(pos[1], 'burn <视频> <字幕> <输出>'), need(pos[2], 'burn <视频> <字幕> <输出>'), { style: opt.style || null });
    case 'mix': return mix(need(pos[0], 'mix <视频> <音频> <输出>'), need(pos[1], 'mix <视频> <音频> <输出>'), need(pos[2], 'mix <视频> <音频> <输出>'), { originalDb: opt['original-db'] !== undefined ? Number(opt['original-db']) : null });
    case 'concat': return concat(need(pos[0], 'concat <输出> <片段...>'), pos.slice(1));
    case 'shrink': return shrink(need(pos[0], 'shrink <输入> <输出> [--max-mb 19]'), need(pos[1], 'shrink <输入> <输出> [--max-mb 19]'), { maxMb: opt['max-mb'] ? Number(opt['max-mb']) : 19 });
    case 'strip': return strip(need(pos[0], 'strip <输入> <输出>'), need(pos[1], 'strip <输入> <输出>'));
    case 'fetch': return fetchTo(need(pos[0], 'fetch <链接> <输出>'), need(pos[1], 'fetch <链接> <输出>'));
    default: throw new UsageError(HELP);
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  main(process.argv.slice(2)).then(out, (e) => { console.error(e instanceof UsageError ? e.message : e.stack); process.exitCode = 1; });
}
