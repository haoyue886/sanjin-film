import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CLI = path.join(ROOT, 'tools', 'asset.mjs');

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'sanjin-lib-'));
}

function run(args, { lib, cwd } = {}) {
  const r = spawnSync(process.execPath, [CLI, ...args], {
    cwd: cwd || process.cwd(),
    env: { ...process.env, SANJIN_LIBRARY: lib },
    encoding: 'utf8',
  });
  return { code: r.status, out: `${r.stdout}${r.stderr}`.trim() };
}

function fixture(dir, name, bytes = 'fake-bytes') {
  const p = path.join(dir, name);
  fs.writeFileSync(p, bytes);
  return p;
}

test('init 建出 index.json', () => {
  const lib = tmp();
  const r = run(['init'], { lib });
  assert.equal(r.code, 0, r.out);
  const index = JSON.parse(fs.readFileSync(path.join(lib, 'index.json'), 'utf8'));
  assert.equal(index.version, 1);
  assert.deepEqual(index.assets, []);
});

test('add 复制文件、算 sha、按扩展名归类', () => {
  const lib = tmp();
  const src = tmp();
  const file = fixture(src, 'idle.webm', 'webm-payload');
  const r = run(['add', file, '--role', '叁金', '--action', '待机', '--tags', '循环,透明'], { lib });
  assert.equal(r.code, 0, r.out);
  const index = JSON.parse(fs.readFileSync(path.join(lib, 'index.json'), 'utf8'));
  assert.equal(index.assets.length, 1);
  const a = index.assets[0];
  assert.equal(a.type, 'clip');
  assert.equal(a.role, '叁金');
  assert.equal(a.action, '待机');
  assert.deepEqual(a.tags, ['循环', '透明']);
  assert.equal(a.loop, false);
  assert.equal(a.sha256.length, 64);
  assert.ok(fs.existsSync(path.join(lib, a.path)), '母版应落在库里');
  assert.ok(a.path.startsWith('动图/叁金/'), a.path);
});

test('add 拒绝重复内容', () => {
  const lib = tmp();
  const src = tmp();
  const f1 = fixture(src, 'a.png', 'same');
  const f2 = fixture(src, 'b.png', 'same');
  assert.equal(run(['add', f1, '--role', '叁金', '--action', '站立'], { lib }).code, 0);
  const r = run(['add', f2, '--role', '叁金', '--action', '站立-重复'], { lib });
  assert.equal(r.code, 1);
  assert.match(r.out, /已在库中/);
});

test('add 缺文件时报错退出 1', () => {
  const lib = tmp();
  const r = run(['add', '/nope/missing.png', '--role', '叁金'], { lib });
  assert.equal(r.code, 1);
  assert.match(r.out, /找不到文件/);
});

test('search 按角色 / 标签命中，未命中返回 0 条', () => {
  const lib = tmp();
  const src = tmp();
  run(['add', fixture(src, 'idle.webm', 'x1'), '--role', '叁金', '--action', '待机', '--tags', '循环,透明'], { lib });
  run(['add', fixture(src, 'point.png', 'x2'), '--role', '叁金', '--action', '指向', '--tags', '静态'], { lib });
  run(['add', fixture(src, 'room.png', 'x3'), '--role', '背景', '--action', '工位'], { lib });

  const byRole = run(['search', '--role', '叁金'], { lib });
  assert.equal(byRole.code, 0);
  assert.match(byRole.out, /待机/);
  assert.match(byRole.out, /指向/);
  assert.doesNotMatch(byRole.out, /工位/);

  const byTag = run(['search', '--tag', '循环'], { lib });
  assert.match(byTag.out, /待机/);
  assert.doesNotMatch(byTag.out, /指向/);

  const miss = run(['search', '--role', '不存在的角色'], { lib });
  assert.equal(miss.code, 0);
  assert.match(miss.out, /0 条/);
});

test('search --json 输出可解析', () => {
  const lib = tmp();
  const src = tmp();
  run(['add', fixture(src, 'a.png', 'j1'), '--role', '叁金', '--action', '站立'], { lib });
  const r = run(['search', '--role', '叁金', '--json'], { lib });
  const rows = JSON.parse(r.out);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].action, '站立');
});

test('use 复制进工程并记录 used_in', () => {
  const lib = tmp();
  const src = tmp();
  run(['add', fixture(src, 'idle.webm', 'u1'), '--role', '叁金', '--action', '待机'], { lib });
  const index = JSON.parse(fs.readFileSync(path.join(lib, 'index.json'), 'utf8'));
  const id = index.assets[0].id;

  const episode = tmp();
  const r = run(['use', id, '--to', path.join(episode, 'assets'), '--episode', '001'], { lib, cwd: episode });
  assert.equal(r.code, 0, r.out);
  assert.ok(fs.existsSync(path.join(episode, 'assets', path.basename(index.assets[0].path))));
  const after = JSON.parse(fs.readFileSync(path.join(lib, 'index.json'), 'utf8'));
  assert.deepEqual(after.assets[0].used_in, ['001']);
  assert.match(r.out, /video/);
});

test('check 通过；文件丢了就失败', () => {
  const lib = tmp();
  const src = tmp();
  run(['add', fixture(src, 'a.png', 'c1'), '--role', '叁金', '--action', '站立'], { lib });
  assert.equal(run(['check'], { lib }).code, 0);

  const index = JSON.parse(fs.readFileSync(path.join(lib, 'index.json'), 'utf8'));
  fs.rmSync(path.join(lib, index.assets[0].path));
  const r = run(['check'], { lib });
  assert.equal(r.code, 1);
  assert.match(r.out, /文件不存在/);
});
