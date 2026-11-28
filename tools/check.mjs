#!/usr/bin/env node
// 结构检查。CI 和本地都跑这一个。
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.argv[2] || path.join(import.meta.dirname, '..'));
const errors = [];
const ok = (cond, msg) => { if (!cond) errors.push(msg); };

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function frontmatter(text) {
  const m = /^---\n([\s\S]*?)\n---/.exec(text);
  if (!m) return null;
  const out = {};
  for (const line of m[1].split('\n')) {
    const kv = /^([a-zA-Z_-]+):\s*(.+)$/.exec(line);
    if (kv) out[kv[1]] = kv[2].trim();
  }
  return out;
}

function linksIn(text) {
  return [...text.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]);
}

// 1. SKILL.md
ok(fs.existsSync(path.join(ROOT, 'SKILL.md')), '缺 SKILL.md');
if (fs.existsSync(path.join(ROOT, 'SKILL.md'))) {
  const text = read('SKILL.md');
  const fm = frontmatter(text);
  ok(fm, 'SKILL.md 缺 frontmatter');
  for (const key of ['name', 'description', 'version']) {
    ok(fm && fm[key], `SKILL.md frontmatter 缺 ${key}`);
  }
  for (const href of linksIn(text)) {
    if (/^https?:/.test(href) || href.startsWith('#')) continue;
    const target = href.split('#')[0];
    ok(fs.existsSync(path.join(ROOT, target)), `SKILL.md 引用的文件不存在：${target}`);
  }
}

// 2. references：每个都有标题，内部链接能解析
const refDir = path.join(ROOT, 'references');
ok(fs.existsSync(refDir), '缺 references/');
const refFiles = fs.existsSync(refDir) ? fs.readdirSync(refDir).filter((f) => f.endsWith('.md')) : [];
ok(refFiles.length >= 7, `references 只有 ${refFiles.length} 个文件，应该有 01–10`);
for (const f of refFiles) {
  const text = fs.readFileSync(path.join(refDir, f), 'utf8');
  ok(/^# \S/m.test(text), `references/${f} 缺一级标题`);
  for (const href of linksIn(text)) {
    if (/^https?:/.test(href) || href.startsWith('#')) continue;
    const target = href.split('#')[0];
    ok(fs.existsSync(path.join(refDir, target)) || fs.existsSync(path.join(ROOT, target)),
      `references/${f} 引用不存在：${target}`);
  }
}

// 3. templates
const tplDir = path.join(ROOT, 'templates');
ok(fs.existsSync(tplDir), '缺 templates/');
for (const f of ['制作单.md', '镜头剧本.md', '检查清单.md', '角色卡.md', '素材清单.md']) {
  ok(fs.existsSync(path.join(tplDir, f)), `缺 templates/${f}`);
}
ok(fs.existsSync(path.join(tplDir, 'page.html')), '缺 templates/page.html');

// 4. 规则台账
ok(fs.existsSync(path.join(ROOT, '规则台账.md')), '缺 规则台账.md');
if (fs.existsSync(path.join(ROOT, '规则台账.md'))) {
  const text = read('规则台账.md');
  for (const col of ['编号', '规则', '来源', '落在哪', '状态']) {
    ok(text.includes(col), `规则台账表头缺 ${col}`);
  }
}

// 5. 三个 agent 的入口
for (const f of ['CLAUDE.md', 'AGENTS.md', 'GEMINI.md']) {
  ok(fs.existsSync(path.join(ROOT, f)), `缺 ${f}`);
  if (fs.existsSync(path.join(ROOT, f))) {
    ok(read(f).includes('SKILL.md'), `${f} 没有指向 SKILL.md`);
  }
}

// 6. 工具与安装
ok(fs.existsSync(path.join(ROOT, 'tools', 'asset.mjs')), '缺 tools/asset.mjs');
ok(fs.existsSync(path.join(ROOT, 'install.sh')), '缺 install.sh');
ok(fs.existsSync(path.join(ROOT, 'CHANGELOG.md')), '缺 CHANGELOG.md');

if (errors.length) {
  console.error(`结构检查未通过（${errors.length} 条）：`);
  for (const e of errors) console.error(`  · ${e}`);
  process.exit(1);
}
console.log(`结构检查通过：${refFiles.length} 个 reference，SKILL.md 链接全部有效`);
