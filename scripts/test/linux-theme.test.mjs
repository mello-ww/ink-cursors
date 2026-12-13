import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { themeEntries, XCURSOR_SIZES, FRAME_MS } from '../lib/linux.mjs';
import { decodeXcursor } from '../lib/xcursor.mjs';
import { readZip } from '../lib/zip.mjs';
import { spinFrames } from '../lib/render.mjs';

const root = new URL('../../src/', import.meta.url);
const shapes = JSON.parse(readFileSync(new URL('linux.json', root), 'utf8'))
  .map((s) => ({ ...s, source: readFileSync(new URL(`svg/${s.svg}`, root), 'utf8') }));

let byName;
before(() => {
  byName = new Map(themeEntries(shapes).map((e) => [e.name, e]));
});
const text = (name) => byName.get(name).data.toString('utf8');
const meta = (s) => readZip(byName.get(`Ink/hyprcursors/${s.name}.hlc`).data).get('meta.hl').toString('utf8');

test('theme: index.theme and manifest.hl content', () => {
  for (const dir of ['Ink/', 'Ink/cursors/', 'Ink/hyprcursors/']) assert.equal(byName.get(dir)?.type, 'dir', dir);
  assert.equal(text('Ink/index.theme'), '[Icon Theme]\nName=Ink\nComment=A minimal dot cursor theme\nInherits=Adwaita\n');
  assert.equal(text('Ink/manifest.hl'),
    'name = Ink\ndescription = A minimal dot cursor theme\nversion = 1.0\ncursors_directory = hyprcursors\n');
});

test('theme: one Xcursor file per shape with sizes 24..96 and centred hotspots', () => {
  assert.deepEqual(XCURSOR_SIZES, [24, 32, 48, 64, 96]);
  for (const s of shapes) {
    const e = byName.get(`Ink/cursors/${s.name}`);
    assert.equal(e?.type, 'file', s.name);
    const imgs = decodeXcursor(e.data);
    assert.deepEqual([...new Set(imgs.map((i) => i.size))], XCURSOR_SIZES, s.name);
    for (const i of imgs) {
      assert.equal(i.width, i.size);
      assert.equal(i.xhot, i.size / 2, `${s.name} ${i.size}`);
      assert.equal(i.yhot, i.size / 2, `${s.name} ${i.size}`);
    }
  }
});

test('theme: animated shapes have 24 frames of 50 ms per size', () => {
  assert.equal(FRAME_MS, 50);
  for (const s of shapes) {
    const imgs = decodeXcursor(byName.get(`Ink/cursors/${s.name}`).data);
    for (const size of XCURSOR_SIZES) {
      const frames = imgs.filter((i) => i.size === size);
      assert.equal(frames.length, s.animated ? 24 : 1, `${s.name} ${size}`);
      for (const f of frames) assert.equal(f.delay, s.animated ? 50 : 0, `${s.name} ${size}`);
    }
  }
});

test('theme: Xcursor pixels are premultiplied', () => {
  const [img] = decodeXcursor(byName.get('Ink/cursors/default').data);
  for (const p of img.argb) {
    const a = p >>> 24;
    for (const c of [(p >>> 16) & 255, (p >>> 8) & 255, p & 255]) assert.ok(c <= a, `channel ${c} > alpha ${a}`);
  }
});

test('theme: every alias is a relative symlink to an existing shape file', () => {
  for (const s of shapes) {
    for (const alias of s.aliases) {
      const e = byName.get(`Ink/cursors/${alias}`);
      assert.equal(e?.type, 'symlink', alias);
      assert.equal(e.target, s.name, alias);
      assert.ok(!e.target.includes('/'));
    }
  }
  const links = [...byName.values()].filter((e) => e.type === 'symlink');
  assert.equal(links.length, shapes.reduce((n, s) => n + s.aliases.length, 0));
});

test('theme: every shape has an .hlc with meta.hl and its svgs at the root', () => {
  for (const s of shapes) {
    const files = readZip(byName.get(`Ink/hyprcursors/${s.name}.hlc`).data);
    assert.ok(files.has('meta.hl'), s.name);
    const svgs = [...files.keys()].filter((n) => n.endsWith('.svg'));
    assert.equal(svgs.length, s.animated ? 24 : 1, s.name);
    for (const n of files.keys()) assert.ok(!n.includes('/'), n);
  }
});

test('theme: meta.hl lists every alias as define_override and every svg in define_size', () => {
  const lines = (s) => meta(s).trim().split('\n');
  const d = shapes.find((s) => s.name === 'default');
  assert.deepEqual(lines(d), [
    'resize_algorithm = bilinear',
    'hotspot_x = 0.5',
    'hotspot_y = 0.5',
    ...d.aliases.map((a) => `define_override = ${a}`),
    'define_size = 0, default.svg',
  ]);
  const w = lines(shapes.find((s) => s.name === 'wait')).filter((l) => l.startsWith('define_size'));
  assert.equal(w.length, 24);
  assert.equal(w[0], 'define_size = 0, wait-00.svg, 50');
  assert.equal(w[23], 'define_size = 0, wait-23.svg, 50');
});

test('theme: hlc svgs are the source svgs', () => {
  for (const s of shapes) {
    const files = readZip(byName.get(`Ink/hyprcursors/${s.name}.hlc`).data);
    if (s.animated) {
      spinFrames(s.source, 24).forEach((f, i) =>
        assert.equal(files.get(`${s.name}-${String(i).padStart(2, '0')}.svg`).toString('utf8'), f, `${s.name} ${i}`));
    } else {
      assert.equal(files.get(`${s.name}.svg`).toString('utf8'), s.source, s.name);
    }
  }
});
