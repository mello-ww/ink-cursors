import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildDemo } from '../lib/demo.mjs';

const root = new URL('../../src/', import.meta.url);
const roles = JSON.parse(readFileSync(new URL('roles.json', root), 'utf8'))
  .map((r) => ({ ...r, source: readFileSync(new URL(`svg/${r.svg}`, root), 'utf8') }));
const demo = buildDemo(roles);

test('demo: one svg document with two panels of 17 cursors', () => {
  assert.match(demo, /^<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.equal((demo.match(/<svg /g) || []).length, 1 + 2 * roles.length);
  assert.ok(!demo.includes('<?xml'));
});

test('demo: unique ids and every reference resolves', () => {
  const ids = [...demo.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'duplicate id');
  for (const [, ref] of demo.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(ref), ref);
});

test('demo: only animated roles spin, 1.2 s per turn', () => {
  const spins = demo.match(/<animateTransform [^>]*>/g) || [];
  assert.equal(spins.length, 2 * roles.filter((r) => r.animated).length);
  for (const s of spins) {
    assert.match(s, /type="rotate"/);
    assert.match(s, /from="0 16 16"/);
    assert.match(s, /to="360 16 16"/);
    assert.match(s, /dur="1.2s"/);
    assert.match(s, /repeatCount="indefinite"/);
  }
});

test('demo: every role is labelled', () => {
  for (const r of roles) assert.ok(demo.includes(`>${r.label}</text>`), r.label);
});

test('demo: light and dark backgrounds', () => {
  assert.ok(demo.includes('fill="#F1EFE8"'));
  assert.ok(demo.includes('fill="#1A1A19"'));
});
