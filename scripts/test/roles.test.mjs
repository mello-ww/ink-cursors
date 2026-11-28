import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { renderSvg } from '../lib/render.mjs';

const root = new URL('../../src/', import.meta.url);
const roles = JSON.parse(readFileSync(new URL('roles.json', root), 'utf8'));
const svgOf = (r) => readFileSync(new URL(`svg/${r.svg}`, root), 'utf8');

const KEYS = ['Arrow', 'Help', 'AppStarting', 'Wait', 'Crosshair', 'IBeam', 'NWPen', 'No', 'SizeNS', 'SizeWE', 'SizeNWSE', 'SizeNESW', 'SizeAll', 'UpArrow', 'Hand', 'Pin', 'Person'];
const FILES = ['normal', 'help', 'working', 'busy', 'precision', 'text', 'handwriting', 'unavailable', 'resize-ns', 'resize-we', 'resize-nwse', 'resize-nesw', 'move', 'alternate', 'link', 'location', 'person'];

test('roles: 17 keys in registry order', () => {
  assert.deepEqual(roles.map((r) => r.key), KEYS);
});

test('roles: every svg exists with viewBox 0 0 32 32', () => {
  for (const r of roles) {
    assert.ok(existsSync(new URL(`svg/${r.svg}`, root)), r.svg);
    assert.match(svgOf(r), /viewBox="0 0 32 32"/, r.svg);
  }
});

test('roles: animated roles have #spin, the others do not', () => {
  for (const r of roles) {
    assert.equal(r.animated, r.key === 'AppStarting' || r.key === 'Wait', r.key);
    assert.equal(/id="spin"/.test(svgOf(r)), r.animated, r.svg);
  }
});

test('roles: file names and hotspots', () => {
  assert.deepEqual(roles.map((r) => r.file), FILES);
  for (const r of roles) assert.deepEqual(r.hotspot, [16, 16], r.key);
});

test('roles: alpha is correct at 32 px', () => {
  const { rgba } = renderSvg(svgOf(roles[0]), 32);
  const a = (x, y) => rgba[(y * 32 + x) * 4 + 3];
  let partial = false;
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] > 0 && rgba[i] < 255) partial = true;
  assert.ok(partial, 'no semi-transparent pixel');
  for (let i = 0; i < 32; i++) {
    assert.equal(a(i, 0), 0); assert.equal(a(i, 31), 0);
    assert.equal(a(0, i), 0); assert.equal(a(31, i), 0);
  }
});
