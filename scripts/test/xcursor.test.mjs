import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeXcursor, decodeXcursor } from '../lib/xcursor.mjs';

const IMAGE = 0xfffd0002;

function image(size, delay = 0, fill = [0, 0, 0, 0]) {
  const rgba = Buffer.alloc(size * size * 4);
  for (let i = 0; i < rgba.length; i += 4) rgba.set(fill, i);
  return { size, width: size, height: size, xhot: size / 2, yhot: size / 2, delay, rgba };
}

test('xcursor: header and table of contents', () => {
  const buf = encodeXcursor([image(24), image(32), image(48)]);
  assert.equal(buf.toString('ascii', 0, 4), 'Xcur');
  assert.equal(buf.readUInt32LE(4), 16);
  assert.equal(buf.readUInt32LE(8), 0x00010000);
  assert.equal(buf.readUInt32LE(12), 3);
  let last = 0;
  [24, 32, 48].forEach((size, i) => {
    const e = 16 + i * 12;
    assert.equal(buf.readUInt32LE(e), IMAGE);
    assert.equal(buf.readUInt32LE(e + 4), size);
    const pos = buf.readUInt32LE(e + 8);
    assert.ok(pos > last, 'positions increase');
    last = pos;
  });
});

test('xcursor: image chunk header', () => {
  const buf = encodeXcursor([image(32, 50)]);
  const pos = buf.readUInt32LE(16 + 8);
  assert.deepEqual(
    [0, 4, 8, 12, 16, 20, 24, 28, 32].map((o) => buf.readUInt32LE(pos + o)),
    [36, IMAGE, 32, 1, 32, 32, 16, 16, 50],
  );
  assert.equal(buf.length, pos + 36 + 32 * 32 * 4);
});

test('xcursor: pixels are premultiplied ARGB little-endian', () => {
  const buf = encodeXcursor([image(2, 0, [128, 0, 0, 128])]);
  const px = buf.readUInt32LE(16 + 8) + 36;
  assert.equal(buf.readUInt32LE(px), 0x80800000);
  assert.deepEqual([...buf.subarray(px, px + 4)], [0x00, 0x00, 0x80, 0x80]);
});

test('xcursor: rows are stored top-down', () => {
  const img = image(2);
  img.rgba.set([0, 0, 255, 255], 0); // top-left pixel blue
  const buf = encodeXcursor([img]);
  const px = buf.readUInt32LE(16 + 8) + 36;
  assert.equal(buf.readUInt32LE(px), 0xff0000ff);
});

test('xcursor: decode round-trips encode', () => {
  const imgs = [image(24, 50, [10, 20, 30, 40]), image(24, 50), image(32, 0, [1, 2, 3, 255])];
  const out = decodeXcursor(encodeXcursor(imgs));
  assert.equal(out.length, 3);
  out.forEach((o, i) => {
    for (const k of ['size', 'width', 'height', 'xhot', 'yhot', 'delay']) assert.equal(o[k], imgs[i][k], k);
  });
  assert.equal(out[0].argb[0], (40 << 24 | 10 << 16 | 20 << 8 | 30) >>> 0);
});

test('xcursor: decode rejects a bad magic', () => {
  const buf = encodeXcursor([image(24)]);
  buf.write('Xcux', 0, 'ascii');
  assert.throws(() => decodeXcursor(buf), /Xcursor/);
});
