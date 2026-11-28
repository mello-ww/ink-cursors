import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeAni } from '../lib/ani.mjs';

function chunks(buf, start, end) {
  const out = [];
  for (let p = start; p < end; ) {
    const id = buf.toString('ascii', p, p + 4);
    const size = buf.readUInt32LE(p + 4);
    out.push({ id, size, at: p });
    p += 8 + size + (size & 1);
  }
  return out;
}

test('ani: structure', () => {
  const buf = encodeAni([Buffer.alloc(10, 1), Buffer.alloc(10, 2), Buffer.alloc(10, 3)], { jiffies: 3 });
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buf.toString('ascii', 8, 12), 'ACON');
  assert.equal(buf.readUInt32LE(4), buf.length - 8);
  const top = chunks(buf, 12, buf.length);
  const anih = top.find((c) => c.id === 'anih');
  assert.equal(anih.size, 36);
  const d = anih.at + 8;
  assert.equal(buf.readUInt32LE(d), 36);
  assert.equal(buf.readUInt32LE(d + 4), 3);
  assert.equal(buf.readUInt32LE(d + 8), 3);
  assert.equal(buf.readUInt32LE(d + 28), 3);
  assert.equal(buf.readUInt32LE(d + 32), 1);
  const list = top.find((c) => c.id === 'LIST');
  assert.equal(buf.toString('ascii', list.at + 8, list.at + 12), 'fram');
  const icons = chunks(buf, list.at + 12, list.at + 8 + list.size);
  assert.deepEqual(icons.map((c) => c.id), ['icon', 'icon', 'icon']);
});

test('ani: odd-size padding', () => {
  const buf = encodeAni([Buffer.alloc(5, 7), Buffer.alloc(4, 8)], { jiffies: 3 });
  assert.equal(buf.readUInt32LE(4), buf.length - 8);
  assert.equal(buf.length % 2, 0);
  const list = chunks(buf, 12, buf.length).find((c) => c.id === 'LIST');
  const icons = chunks(buf, list.at + 12, list.at + 8 + list.size);
  assert.equal(icons.length, 2);
  assert.equal(icons[0].size, 5);
  assert.equal(icons[1].at % 2, 0);
  assert.equal(buf[icons[1].at + 8], 8);
});
