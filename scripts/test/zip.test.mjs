import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createZip, readZip } from '../lib/zip.mjs';

const entries = [
  { name: 'meta.hl', data: Buffer.from('hotspot_x = 0.5\n') },
  { name: 'default.svg', data: Buffer.from('<svg/>') },
  { name: 'check.txt', data: Buffer.from('123456789') },
];

test('zip: stored entries read back with correct CRC', () => {
  const zip = createZip(entries);
  const files = readZip(zip);
  assert.deepEqual([...files.keys()], entries.map((e) => e.name));
  for (const e of entries) assert.deepEqual(files.get(e.name), e.data);
  assert.equal(zip.readUInt16LE(8), 0, 'method 0 (stored)');
  assert.equal(zip.readUInt16LE(6) & 0x0800, 0x0800, 'UTF-8 flag');
});

test('zip: CRC of "123456789" is 0xCBF43926', () => {
  const zip = createZip([{ name: 'check.txt', data: Buffer.from('123456789') }]);
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  assert.equal(zip.readUInt32LE(14), 0xcbf43926);
});

test('zip: entries sit at the archive root', () => {
  for (const name of readZip(createZip(entries)).keys()) assert.ok(!name.includes('/'), name);
});

test('zip: readZip rejects a corrupted entry', () => {
  const zip = createZip(entries);
  const at = zip.indexOf('123456789');
  zip[at] = 0x30;
  assert.throws(() => readZip(zip), /CRC/);
});

test('zip: same input gives the same bytes', () => {
  assert.deepEqual(createZip(entries), createZip(entries));
});
