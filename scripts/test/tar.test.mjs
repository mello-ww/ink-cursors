import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { createTar, readTar, gzipStable, MTIME } from '../lib/tar.mjs';

const entries = [
  { name: 'Ink/cursors/left_ptr', type: 'symlink', target: 'default' },
  { name: 'Ink/', type: 'dir' },
  { name: 'Ink/cursors/default', type: 'file', data: Buffer.from('Xcur...') },
  { name: 'Ink/cursors/', type: 'dir' },
  { name: 'Ink/index.theme', type: 'file', data: Buffer.alloc(700, 0x61) },
];

test('tar: files, dirs and symlinks round-trip', () => {
  const out = Object.fromEntries(readTar(createTar(entries)).map((e) => [e.name, e]));
  assert.equal(out['Ink/'].type, 'dir');
  assert.equal(out['Ink/'].mode, 0o755);
  assert.equal(out['Ink/cursors/default'].type, 'file');
  assert.equal(out['Ink/cursors/default'].mode, 0o644);
  assert.deepEqual(out['Ink/cursors/default'].data, Buffer.from('Xcur...'));
  assert.deepEqual(out['Ink/index.theme'].data, Buffer.alloc(700, 0x61));
  assert.equal(out['Ink/cursors/left_ptr'].type, 'symlink');
  assert.equal(out['Ink/cursors/left_ptr'].target, 'default');
  assert.equal(out['Ink/cursors/left_ptr'].mode, 0o777);
});

test('tar: entries are sorted and mtime is fixed', () => {
  const out = readTar(createTar(entries));
  const names = out.map((e) => e.name);
  assert.deepEqual(names, [...names].sort());
  for (const e of out) assert.equal(e.mtime, MTIME, e.name);
  assert.equal(MTIME, 1797120000);
});

test('tar: header checksum is valid', () => {
  const tar = createTar(entries);
  assert.equal(tar.length % 512, 0);
  assert.equal(tar.toString('ascii', 257, 262), 'ustar');
  tar[0] ^= 1; // corrupt the first header
  assert.throws(() => readTar(tar), /checksum/);
});

test('tar: gzipStable is byte-identical across calls and has OS byte 3', () => {
  const tar = createTar(entries);
  const a = gzipStable(tar);
  const b = gzipStable(createTar(entries));
  assert.deepEqual(a, b);
  assert.equal(a[9], 3);
  assert.equal(a.readUInt32LE(4), 0, 'gzip mtime is zero');
  assert.deepEqual(gunzipSync(a), tar);
});
