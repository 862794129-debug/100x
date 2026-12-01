#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync, copyFileSync, realpathSync } from 'node:fs';
import { join, resolve, extname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const ROOT = resolve(process.env.MOCK_CHANNEL_DIR || '.mock-channel');
const SIZES = { '9:16': [720, 1280], '16:9': [1280, 720], '1:1': [1024, 1024], '3:4': [768, 1024], '4:3': [1024, 768] };

class UsageError extends Error {}

function ff(args) {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-v', 'error', '-nostdin', '-y', ...args], { encoding: 'utf8' });
  if (r.error?.code === 'ENOENT') throw new UsageError('找不到 ffmpeg。');
  if (r.status !== 0) throw new UsageError('ffmpeg 失败：' + (r.stderr || '').trim().split('\n').slice(-2).join(' | '));
}

function flags(argv) {
  const pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) { const k = argv[i].slice(2), v = argv[i + 1]; if (v === undefined || v.startsWith('--')) opt[k] = true; else { opt[k] = v; i++; } }
    else pos.push(argv[i]);
  }
  return { pos, opt };
}

const dir = (name) => { const p = join(ROOT, name); mkdirSync(p, { recursive: true }); return p; };
const hash = (s) => createHash('sha256').update(s).digest('hex');
const colour = (s) => '0x' + hash(s).slice(0, 6);
const record = (id) => join(dir('tasks'), id + '.json');
const saveTask = (task) => { writeFileSync(record(task.task_id), JSON.stringify(task, null, 2)); return task; };

function asset(id) {
  const p = join(dir('assets'), id + '.json');
  if (!existsSync(p)) throw new UsageError(`没有这个素材：${id}`);
  return JSON.parse(readFileSync(p, 'utf8'));
}

function upload(file) {
  if (!existsSync(file)) throw new UsageError(`文件不存在：${file}`);
  const bytes = readFileSync(file);
  const id = 'mock_asset_' + hash(bytes).slice(0, 32);
  const ext = extname(file).toLowerCase();
  const kind = ['.png', '.jpg', '.jpeg', '.webp'].includes(ext) ? 'image' : ['.mp3', '.wav', '.m4a', '.aac'].includes(ext) ? 'audio' : 'video';
  const stored = join(dir('assets'), id + ext);
  copyFileSync(file, stored);
  writeFileSync(join(dir('assets'), id + '.json'), JSON.stringify({ asset_id: id, kind, file: stored }));
  return { asset_id: id, kind, size_bytes: bytes.length };
}

function task(kind, prompt, opt, make) {
  if (!prompt) throw new UsageError('要写提示词：--prompt "…"');
  const id = 'mock_task_' + randomBytes(16).toString('hex');
  const file = join(dir('outputs'), id + (kind === 'image' ? '.png' : '.mp4'));
  make(file);
  return saveTask({ task_id: id, model: opt.model || `mock-${kind}`, status: 'succeeded', progress: 100, prompt, charged_credits: 0, outputs: [{ kind, url: pathToFileURL(file).href }], poll_after_ms: 0 });
}

function image(opt) {
  const [w, h] = SIZES[opt.ratio || '1:1'] || SIZES['1:1'];
  const refs = String(opt.refs || '').split(',').filter(Boolean).map(asset).filter((a) => a.kind === 'image');
  return task('image', opt.prompt, opt, (file) => {
    if (refs.length) ff(['-i', refs[0].file, '-vf', `scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:${colour(opt.prompt)}`, '-frames:v', '1', file]);
    else ff(['-f', 'lavfi', '-i', `color=c=${colour(opt.prompt)}:s=${w}x${h}`, '-frames:v', '1', file]);
  });
}

function video(opt) {
  const [w, h] = SIZES[opt.ratio || '9:16'] || SIZES['9:16'];
  const seconds = Number(opt.seconds || 5);
  if (!(seconds > 0 && seconds <= 30)) throw new UsageError('--seconds 要在 0 到 30 之间。');
  const first = opt.first ? asset(opt.first) : String(opt.refs || '').split(',').filter(Boolean).map(asset).find((a) => a.kind === 'image');
  return task('video', opt.prompt, opt, (file) => {
    const frames = Math.round(seconds * 24);
    const enc = ['-t', String(seconds), '-r', '24', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-an', file];
    if (first) ff(['-loop', '1', '-i', first.file, '-vf', `scale=${w * 2}:${h * 2}:force_original_aspect_ratio=increase,crop=${w * 2}:${h * 2},zoompan=z='min(zoom+0.0015,1.3)':d=${frames}:s=${w}x${h}:fps=24`, ...enc]);
    else ff(['-f', 'lavfi', '-i', `color=c=${colour(opt.prompt)}:s=${w}x${h}:r=24`, '-vf', `drawbox=x='mod(t*120,${w})':y=${Math.round(h / 2)}:w=60:h=60:color=white@0.8:t=fill`, ...enc]);
  });
}

function main(argv) {
  const [cmd, ...rest] = argv;
  const { pos, opt } = flags(rest);
  switch (cmd) {
    case 'upload': return upload(pos[0]);
    case 'image': return image(opt);
    case 'video': return video(opt);
    case 'task': { const p = record(pos[0] || ''); if (!existsSync(p)) throw new UsageError('没有这个任务。'); return JSON.parse(readFileSync(p, 'utf8')); }
    case 'balance': return { currency: 'mock', available: 999999 };
    case 'transcribe': return { lines: [], note: '假通道不听写；视频识别照本机备选做。' };
    default: throw new UsageError('用法：mock-channel.mjs upload <文件> | image --prompt … [--refs id,id] [--ratio 1:1] | video --prompt … [--seconds 5] [--ratio 9:16] [--first id] [--refs id] | task <任务号> | balance | transcribe <音频>');
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  try { console.log(JSON.stringify(main(process.argv.slice(2)))); }
  catch (e) { console.error(e instanceof UsageError ? e.message : e.stack); process.exitCode = 1; }
}
