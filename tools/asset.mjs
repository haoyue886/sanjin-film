#!/usr/bin/env node
// 素材库工具。零依赖，三个 agent 都能直接跑。
// 库里是母版，工程里是副本；每条资产都记来源，下一期先搜后做。

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';

const TYPE_DIR = { image: '静帧', clip: '动图', audio: '声音', model: '三维', doc: '资料' };
const EXT_TYPE = {
  '.png': 'image', '.jpg': 'image', '.jpeg': 'image', '.webp': 'image', '.gif': 'image', '.apng': 'image',
  '.webm': 'clip', '.mp4': 'clip', '.mov': 'clip', '.mkv': 'clip', '.m4v': 'clip',
  '.wav': 'audio', '.mp3': 'audio', '.m4a': 'audio', '.aac': 'audio', '.flac': 'audio',
  '.blend': 'model', '.glb': 'model', '.gltf': 'model', '.fbx': 'model', '.usdz': 'model',
};
const BOOLS = new Set(['loop', 'alpha', 'json', 'force', 'help']);

function die(msg, code = 1) {
  console.error(msg);
  process.exit(code);
}

function parseArgs(argv) {
  const pos = [];
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { pos.push(a); continue; }
    const k = a.slice(2);
    if (BOOLS.has(k)) { opts[k] = true; continue; }
    const v = argv[i + 1];
    if (v === undefined || v.startsWith('--')) die(`--${k} 需要一个值`);
    opts[k] = v;
    i++;
  }
  return { pos, opts };
}

function libraryRoot() {
  if (process.env.SANJIN_LIBRARY) return path.resolve(process.env.SANJIN_LIBRARY);
  const local = path.resolve(process.cwd(), '素材库');
  if (fs.existsSync(local)) return local;
  return path.join(os.homedir(), 'Movies', '素材库');
}

function indexPath(root) {
  return path.join(root, 'index.json');
}

function load(root) {
  const p = indexPath(root);
  if (!fs.existsSync(p)) return { version: 1, updated: null, assets: [] };
  let data;
  try {
    data = JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (e) {
    die(`index.json 不是合法 JSON：${e.message}`);
  }
  if (!Array.isArray(data.assets)) die('index.json 缺少 assets 数组');
  return data;
}

function save(root, data) {
  data.updated = new Date().toISOString().slice(0, 10);
  fs.mkdirSync(root, { recursive: true });
  fs.writeFileSync(indexPath(root), `${JSON.stringify(data, null, 2)}\n`);
}

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function slug(s) {
  return String(s)
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function uniqueId(data, base) {
  const taken = new Set(data.assets.map((a) => a.id));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

function uniqueFile(dir, name) {
  const ext = path.extname(name);
  const stem = name.slice(0, -ext.length);
  let candidate = name;
  let n = 2;
  while (fs.existsSync(path.join(dir, candidate))) {
    candidate = `${stem}-${n}${ext}`;
    n++;
  }
  return candidate;
}

function parseSize(v) {
  if (!v) return null;
  const m = /^(\d+)\s*[x*×]\s*(\d+)$/.exec(String(v).trim());
  if (!m) die(`--size 需要写成 1080x1920，收到 ${v}`);
  return [Number(m[1]), Number(m[2])];
}

function fmt(a) {
  const tags = (a.tags || []).join(',');
  return `${a.id}  |  ${a.action}  |  ${tags || '-'}  |  ${a.path}`;
}

function matches(a, o) {
  if (o.role && !String(a.role).includes(o.role)) return false;
  if (o.action && !String(a.action).includes(o.action)) return false;
  if (o.type && a.type !== o.type) return false;
  if (o.tag) {
    const tags = (a.tags || []).map((t) => String(t).toLowerCase());
    const want = String(o.tag).toLowerCase();
    if (!tags.some((t) => t.includes(want))) return false;
  }
  if (o.q) {
    const hay = [a.id, a.role, a.action, ...(a.tags || []), a.source?.prompt || '', a.note || ''].join(' ').toLowerCase();
    if (!hay.includes(String(o.q).toLowerCase())) return false;
  }
  return true;
}

function usage() {
  console.log(`用法：
  asset.mjs init
  asset.mjs add <文件> --role <角色/类别> --action <动作> [--tags a,b] [--type image|clip|audio|model|doc]
               [--loop] [--alpha] [--size 1080x1920] [--duration 3]
               [--prompt "生成提示词"] [--tool kling] [--model "1.6"] [--note "备注"] [--license own]
  asset.mjs search [--role X] [--action X] [--tag X] [--type X] [--q 关键词] [--json]
  asset.mjs use <id> [--to assets] [--episode 001]
  asset.mjs list
  asset.mjs check

库位置：$SANJIN_LIBRARY → ./素材库 → ~/Movies/素材库`);
}

function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const { pos, opts } = parseArgs(rest);
  if (!cmd || cmd === 'help' || opts.help) { usage(); return; }
  const root = libraryRoot();

  if (cmd === 'init') {
    fs.mkdirSync(root, { recursive: true });
    if (!fs.existsSync(indexPath(root))) save(root, { version: 1, updated: null, assets: [] });
    console.log(`素材库：${root}`);
    return;
  }

  if (cmd === 'add') {
    const file = pos[0];
    if (!file) die('用法：add <文件> --role ... --action ...');
    if (!fs.existsSync(file)) die(`找不到文件：${file}`);
    const abs = path.resolve(file);
    const ext = path.extname(abs).toLowerCase();
    const type = opts.type || EXT_TYPE[ext];
    if (!type) die(`认不出文件类型：${ext || '(无扩展名)'}。用 --type 指定`);
    if (!TYPE_DIR[type]) die(`--type 只能是 ${Object.keys(TYPE_DIR).join(' / ')}`);

    const role = opts.role || '通用';
    const action = opts.action || path.basename(abs, ext);
    const hash = sha256(abs);
    const data = load(root);

    const dup = data.assets.find((a) => a.sha256 === hash);
    if (dup && !opts.force) die(`已在库中：${dup.id}（${dup.path}）。内容相同的文件不重复入库`);

    const dir = path.join(root, TYPE_DIR[type], slug(role));
    fs.mkdirSync(dir, { recursive: true });
    const fname = uniqueFile(dir, `${slug(role)}-${slug(action)}${ext}`);
    fs.copyFileSync(abs, path.join(dir, fname));

    const id = uniqueId(data, `${slug(role)}-${slug(action)}`);
    const entry = {
      id,
      type,
      role,
      action,
      tags: (opts.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
      path: path.relative(root, path.join(dir, fname)).split(path.sep).join('/'),
      size: parseSize(opts.size),
      duration: opts.duration ? Number(opts.duration) : null,
      loop: Boolean(opts.loop),
      alpha: Boolean(opts.alpha),
      sha256: hash,
      source: {
        tool: opts.tool || null,
        model: opts.model || null,
        prompt: opts.prompt || null,
        ref: opts.ref || null,
        date: opts.date || new Date().toISOString().slice(0, 10),
      },
      license: opts.license || 'own',
      used_in: [],
      note: opts.note || null,
    };
    data.assets.push(entry);
    save(root, data);
    console.log(`已入库 ${id}\n  ${entry.path}`);
    if (!opts.prompt && (type === 'image' || type === 'clip')) {
      console.log('  · 没记提示词。下次要复现或微调就无从下手，补上 --prompt 更好。');
    }
    return;
  }

  if (cmd === 'search' || cmd === 'list') {
    const data = load(root);
    const rows = (cmd === 'list' ? data.assets : data.assets.filter((a) => matches(a, opts)))
      .slice()
      .sort((a, b) => (b.used_in?.length || 0) - (a.used_in?.length || 0));
    if (opts.json) {
      console.log(JSON.stringify(rows, null, 2));
      return;
    }
    console.log(`找到 ${rows.length} 条`);
    for (const r of rows) console.log(fmt(r));
    return;
  }

  if (cmd === 'use') {
    const id = pos[0];
    if (!id) die('用法：use <id> [--to assets]');
    const data = load(root);
    const a = data.assets.find((x) => x.id === id);
    if (!a) die(`库里没有 ${id}。先 search 一下`);
    const src = path.join(root, a.path);
    if (!fs.existsSync(src)) die(`母版不见了：${src}`);

    const to = path.resolve(opts.to || 'assets');
    fs.mkdirSync(to, { recursive: true });
    const dest = path.join(to, path.basename(a.path));
    fs.copyFileSync(src, dest);

    const episode = opts.episode || path.basename(process.cwd());
    a.used_in = [...new Set([...(a.used_in || []), episode])];
    save(root, data);

    const rel = path.relative(path.resolve('scenes'), dest).split(path.sep).join('/');
    console.log(`已复制到 ${dest}`);
    if (a.type === 'clip') console.log(`页面里写：<video src="${rel}" at${a.loop ? ' loop' : ''} muted>`);
    else if (a.type === 'image') console.log(`页面里写：<img src="${rel}#t=0,3">`);
    else if (a.type === 'audio') console.log(`页面里写：<audio src="${rel}">`);
    return;
  }

  if (cmd === 'check') {
    const p = indexPath(root);
    if (!fs.existsSync(p)) die(`没有素材库：${root}\n先跑 init`);
    const data = load(root);
    const errors = [];
    const seen = new Set();
    for (const a of data.assets) {
      if (seen.has(a.id)) errors.push(`id 重复：${a.id}`);
      seen.add(a.id);
      if (!a.id || !a.path) { errors.push(`条目字段不全：${JSON.stringify(a).slice(0, 80)}`); continue; }
      if (a.path.includes('..')) { errors.push(`路径越界：${a.id} → ${a.path}`); continue; }
      const abs = path.join(root, a.path);
      if (!fs.existsSync(abs)) { errors.push(`${a.id} 文件不存在：${a.path}`); continue; }
      if (a.sha256 && sha256(abs) !== a.sha256) errors.push(`${a.id} 内容变了：${a.path}`);
    }
    if (errors.length) {
      console.error(`素材库有问题（${errors.length} 条）：`);
      for (const e of errors) console.error(`  · ${e}`);
      process.exit(1);
    }
    console.log(`素材库正常：${data.assets.length} 条资产`);
    return;
  }

  die(`不认识的命令：${cmd}\n跑 asset.mjs help 看看`);
}

main();
