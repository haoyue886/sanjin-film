import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CHECK = path.join(ROOT, 'tools', 'check.mjs');

function check(dir) {
  const r = spawnSync(process.execPath, [CHECK, dir], { cwd: dir, encoding: 'utf8' });
  return { code: r.status, out: `${r.stdout}${r.stderr}`.trim() };
}

function copyRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sanjin-skill-'));
  fs.cpSync(ROOT, dir, {
    recursive: true,
    filter: (src) => !src.includes('/.git') && !src.includes('node_modules') && !src.includes('.DS_Store'),
  });
  return dir;
}

test('仓库结构检查通过', () => {
  const r = check(ROOT);
  assert.equal(r.code, 0, r.out);
});

test('SKILL.md frontmatter 有 name / description / version', () => {
  const text = fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf8');
  assert.match(text, /^---\n/);
  for (const key of ['name', 'description', 'version']) {
    assert.match(text, new RegExp(`^${key}: \\S`, 'm'), `缺少 ${key}`);
  }
});

test('缺了被引用的 reference 会被查出来', () => {
  const dir = copyRepo();
  fs.rmSync(path.join(dir, 'references', '08-角色资产.md'));
  const r = check(dir);
  assert.equal(r.code, 1);
  assert.match(r.out, /08-角色资产\.md/);
});

test('规则台账存在且表头完整', () => {
  const text = fs.readFileSync(path.join(ROOT, '规则台账.md'), 'utf8');
  for (const col of ['编号', '规则', '来源', '落在哪', '状态']) {
    assert.match(text, new RegExp(col), `表头缺少 ${col}`);
  }
});

test('三个 agent 的入口文件都指向 SKILL.md', () => {
  for (const f of ['CLAUDE.md', 'AGENTS.md', 'GEMINI.md']) {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.match(text, /SKILL\.md/, `${f} 没有指向 SKILL.md`);
  }
});
