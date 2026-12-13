import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDemo } from '../lib/demo.mjs';
import { loadRoles, loadLinuxShapes, demoCursors } from '../build.mjs';

const cursors = demoCursors(loadRoles(), loadLinuxShapes());
const demo = buildDemo(cursors);

test('demo: 17 Windows cursors then 7 Linux-only cursors', () => {
  assert.equal(cursors.length, 24);
  assert.equal(cursors.filter((c) => c.linuxOnly).length, 7);
  assert.ok(cursors.slice(0, 17).every((c) => !c.linuxOnly));
});

test('demo: one svg document with two panels of 24 cursors', () => {
  assert.match(demo, /^<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.equal((demo.match(/<svg /g) || []).length, 1 + 2 * 24);
  assert.ok(!demo.includes('<?xml'));
});

test('demo: unique ids and every reference resolves', () => {
  const ids = [...demo.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'duplicate id');
  for (const [, ref] of demo.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(ref), ref);
});

test('demo: only animated cursors spin, 1.2 s per turn', () => {
  const spins = demo.match(/<animateTransform [^>]*>/g) || [];
  assert.equal(spins.length, 2 * cursors.filter((c) => c.animated).length);
  for (const s of spins) {
    assert.match(s, /type="rotate"/);
    assert.match(s, /from="0 16 16"/);
    assert.match(s, /to="360 16 16"/);
    assert.match(s, /dur="1.2s"/);
    assert.match(s, /repeatCount="indefinite"/);
  }
});

test('demo: every cursor is labelled', () => {
  for (const c of cursors) assert.ok(demo.includes(`>${c.label}</text>`), c.label);
});

test('demo: Linux-only cursors are marked', () => {
  assert.equal((demo.match(/>Linux only<\/text>/g) || []).length, 14);
});

test('demo: light and dark backgrounds', () => {
  assert.ok(demo.includes('fill="#F1EFE8"'));
  assert.ok(demo.includes('fill="#1A1A19"'));
});
