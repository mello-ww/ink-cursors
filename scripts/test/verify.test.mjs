import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../build.mjs';
import { verifyDist } from '../verify.mjs';

let clean;
before(async () => {
  clean = mkdtempSync(join(tmpdir(), 'ink-'));
  await build(clean, { extras: false });
});

function copy() {
  const dir = mkdtempSync(join(tmpdir(), 'ink-mut-'));
  cpSync(clean, dir, { recursive: true });
  return dir;
}

test('verifyDist accepts a complete build', () => {
  assert.deepEqual(verifyDist(clean), []);
});

test('verifyDist reports a missing file', () => {
  const dir = copy();
  rmSync(join(dir, 'link.cur'));
  const errs = verifyDist(dir);
  assert.ok(errs.some((e) => e.includes('link.cur')), errs.join('\n'));
});

test('verifyDist reports a wrong hotspot', () => {
  const dir = copy();
  const p = join(dir, 'normal.cur');
  const buf = readFileSync(p);
  buf.writeUInt16LE(0, 6 + 4);
  buf.writeUInt16LE(0, 6 + 6);
  writeFileSync(p, buf);
  const errs = verifyDist(dir);
  assert.ok(errs.some((e) => e.includes('normal.cur') && e.includes('hotspot')), errs.join('\n'));
});

test('verifyDist reports a non-transparent edge', () => {
  const dir = copy();
  const p = join(dir, 'help.cur');
  const buf = readFileSync(p);
  const off = buf.readUInt32LE(6 + 12);
  buf[off + 40 + 3] = 255; // first DIB pixel = bottom-left corner
  writeFileSync(p, buf);
  const errs = verifyDist(dir);
  assert.ok(errs.some((e) => e.includes('help.cur') && e.includes('edge')), errs.join('\n'));
});

test('build keeps every .ani frame under 64 KB', () => {
  const buf = readFileSync(join(clean, 'busy.ani'));
  let p = buf.indexOf('fram') + 4;
  const size = buf.readUInt32LE(p + 4);
  assert.equal(buf.toString('ascii', p, p + 4), 'icon');
  assert.ok(size < 65536, `frame of ${size} bytes`);
});

test('verifyDist reports an oversized frame', () => {
  const dir = copy();
  const p = join(dir, 'busy.ani');
  const buf = readFileSync(p);
  const i = buf.indexOf('fram') + 4;
  buf.writeUInt32LE(70000, i + 4); // declares a huge frame
  writeFileSync(p, buf);
  const errs = verifyDist(dir);
  assert.ok(errs.some((e) => e.includes('busy.ani')), errs.join('\n'));
});

test('verifyDist checks .ani frames', () => {
  const dir = copy();
  const p = join(dir, 'busy.ani');
  const buf = readFileSync(p);
  const i = buf.indexOf('anih');
  buf.writeUInt32LE(5, i + 8 + 28); // wrong iDispRate
  writeFileSync(p, buf);
  const errs = verifyDist(dir);
  assert.ok(errs.some((e) => e.includes('busy.ani')), errs.join('\n'));
});

test('verifyDist reports a missing README.txt', () => {
  const dir = copy();
  rmSync(join(dir, 'README.txt'));
  const errs = verifyDist(dir);
  assert.ok(errs.some((e) => e.includes('README.txt')), errs.join('\n'));
});
