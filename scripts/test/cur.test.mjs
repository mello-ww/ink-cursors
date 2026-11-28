import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeCur } from '../lib/cur.mjs';

const blank = (s) => ({ width: s, height: s, rgba: Buffer.alloc(s * s * 4), hotspot: [s / 2, s / 2] });

test('cur: header and entries', () => {
  const buf = encodeCur([blank(32), blank(64)]);
  assert.equal(buf.readUInt16LE(0), 0);
  assert.equal(buf.readUInt16LE(2), 2);
  assert.equal(buf.readUInt16LE(4), 2);
  assert.equal(buf[6], 32);
  assert.equal(buf.readUInt16LE(10), 16);
  assert.equal(buf.readUInt16LE(12), 16);
  assert.equal(buf[6 + 16], 64);
  assert.equal(buf.readUInt16LE(6 + 16 + 4), 32);
  for (let i = 0; i < 2; i++) {
    const off = buf.readUInt32LE(6 + i * 16 + 12);
    assert.equal(buf.readUInt32LE(off), 40);
  }
  const off0 = buf.readUInt32LE(6 + 12);
  assert.equal(buf.readInt32LE(off0 + 8), 64);
  assert.equal(buf.readUInt16LE(off0 + 14), 32);
});

test('cur: rows are stored bottom-up', () => {
  const img = blank(32);
  for (let x = 0; x < 32; x++) img.rgba.set([255, 0, 0, 255], x * 4);
  const buf = encodeCur([img]);
  const px = buf.readUInt32LE(6 + 12) + 40;
  const last = px + 31 * 32 * 4;
  assert.deepEqual([...buf.subarray(last, last + 4)], [0, 0, 255, 255]);
  assert.equal(buf[px + 3], 0);
});

test('cur: PNG image is embedded as-is', () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  const buf = encodeCur([blank(32), { width: 128, height: 128, png, hotspot: [64, 64] }]);
  const e = 6 + 16;
  assert.equal(buf[e], 128);
  assert.equal(buf.readUInt16LE(e + 4), 64);
  assert.equal(buf.readUInt32LE(e + 8), png.length);
  const off = buf.readUInt32LE(e + 12);
  assert.deepEqual(buf.subarray(off, off + png.length), png);
  assert.equal(off + png.length, buf.length);
});

test('cur: mask size', () => {
  const buf = encodeCur([blank(32)]);
  assert.equal(buf.readUInt32LE(6 + 8), 40 + 32 * 32 * 4 + 32 * 4);
});
