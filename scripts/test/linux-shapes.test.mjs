import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { renderSvg } from '../lib/render.mjs';

const root = new URL('../../src/', import.meta.url);
const shapes = JSON.parse(readFileSync(new URL('linux.json', root), 'utf8'));
const svgOf = (s) => readFileSync(new URL(`svg/${s.svg}`, root), 'utf8');
const byName = Object.fromEntries(shapes.map((s) => [s.name, s]));

const CURSOR_SHAPE_V2 = [
  'default', 'context-menu', 'help', 'pointer', 'progress', 'wait', 'cell', 'crosshair', 'text',
  'vertical-text', 'alias', 'copy', 'move', 'no-drop', 'not-allowed', 'grab', 'grabbing',
  'e-resize', 'n-resize', 'ne-resize', 'nw-resize', 's-resize', 'se-resize', 'sw-resize', 'w-resize',
  'ew-resize', 'ns-resize', 'nesw-resize', 'nwse-resize', 'col-resize', 'row-resize', 'all-scroll',
  'zoom-in', 'zoom-out', 'dnd-ask', 'all-resize',
];
const LINUX_ONLY = ['grab', 'grabbing', 'zoom-in', 'zoom-out', 'copy', 'alias', 'context-menu'];

test('linux: 22 shapes, 7 of them Linux-only', () => {
  assert.equal(shapes.length, 22);
  assert.deepEqual(shapes.filter((s) => s.linuxOnly).map((s) => s.name), LINUX_ONLY);
  for (const s of shapes) {
    assert.equal(typeof s.label, 'string', s.name);
    assert.ok(Array.isArray(s.aliases), s.name);
  }
});

test('linux: every svg exists with viewBox 0 0 32 32', () => {
  for (const s of shapes) {
    assert.ok(existsSync(new URL(`svg/${s.svg}`, root)), s.svg);
    assert.match(svgOf(s), /viewBox="0 0 32 32"/, s.svg);
  }
});

test('linux: animated shapes are progress and wait and have #spin', () => {
  assert.deepEqual(shapes.filter((s) => s.animated).map((s) => s.name), ['progress', 'wait']);
  for (const s of shapes) assert.equal(/id="spin"/.test(svgOf(s)), s.animated, s.name);
});

test('linux: no name or alias appears twice', () => {
  const all = shapes.flatMap((s) => [s.name, ...s.aliases]);
  const seen = new Set();
  for (const n of all) {
    assert.ok(!seen.has(n), `duplicate name ${n}`);
    seen.add(n);
  }
  for (const n of all) assert.match(n, /^[A-Za-z0-9_.-]+$/, n);
});

test('linux: every cursor-shape-v1 name is covered', () => {
  const all = new Set(shapes.flatMap((s) => [s.name, ...s.aliases]));
  for (const n of CURSOR_SHAPE_V2) assert.ok(all.has(n), `missing ${n}`);
});

test('linux: aliases from the spec', () => {
  const has = (shape, alias) => assert.ok(byName[shape].aliases.includes(alias), `${shape} -> ${alias}`);
  has('default', 'left_ptr');
  has('pointer', 'hand2');
  has('not-allowed', 'dnd-none');
  has('move', 'all-resize');
  has('copy', 'dnd-ask');
  has('grab', 'openhand');
  has('grabbing', 'closedhand');
  has('text', 'xterm');
  has('progress', 'left_ptr_watch');
  assert.equal(byName.default.svg, 'normal.svg');
  assert.equal(byName.wait.svg, 'busy.svg');
});

test('linux: new svgs keep their edges transparent', () => {
  for (const s of shapes.filter((x) => x.linuxOnly)) {
    for (const size of [24, 32]) {
      const { rgba } = renderSvg(svgOf(s), size);
      const a = (x, y) => rgba[(y * size + x) * 4 + 3];
      let edge = 0;
      for (let k = 0; k < size; k++) edge += a(k, 0) + a(k, size - 1) + a(0, k) + a(size - 1, k);
      assert.equal(edge, 0, `${s.svg} at ${size} px`);
    }
  }
});
