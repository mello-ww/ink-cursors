import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildInf } from '../lib/inf.mjs';

const roles = JSON.parse(readFileSync(new URL('../../src/roles.json', import.meta.url), 'utf8'));
const ext = (r) => (r.animated ? '.ani' : '.cur');
const inf = buildInf(roles);

test('inf: scheme string in registry order', () => {
  const line = inf.split('\r\n').find((l) => l.includes('Schemes'));
  assert.ok(line, 'Schemes line missing');
  const files = line.match(/"([^"]*)"$/)[1].split(',').map((p) => p.split('\\').pop());
  assert.deepEqual(files, roles.map((r) => r.file + ext(r)));
  assert.equal(files[3], 'busy.ani');
});

test('inf: registers the scheme without changing the active cursors', () => {
  // Otherwise "Ink" is already selected in Pointers and the Apply button stays greyed out.
  for (const r of roles) assert.ok(!inf.includes(`"Control Panel\\Cursors",${r.key},`), r.key);
  assert.ok(!inf.includes('"Control Panel\\Cursors",,'), 'default value written');
  const reg = inf.split('[Scheme.Reg]\r\n')[1].split('\r\n\r\n')[0].split('\r\n');
  assert.equal(reg.length, 1);
  assert.ok(reg[0].startsWith('HKCU,"Control Panel\\Cursors\\Schemes","%SCHEME_NAME%",'));
});

test('inf: no absolute path', () => {
  assert.ok(!inf.includes(':\\'));
});

test('inf: pure ASCII', () => {
  assert.ok(/^[\x00-\x7F]*$/.test(inf), 'non-ASCII character in the .inf');
});

test('inf: CRLF', () => {
  assert.ok(!/[^\r]\n/.test(inf));
  assert.ok(inf.includes('\r\n'));
});

test('inf: copies every file', () => {
  const sec = inf.split('[Scheme.Cur]\r\n')[1].split('\r\n\r\n')[0].split('\r\n');
  assert.deepEqual(sec, roles.map((r) => r.file + ext(r)));
});

test('inf: the scheme is named Ink', () => {
  assert.ok(inf.includes('SCHEME_NAME = "Ink"'));
  assert.ok(inf.includes('CUR_DIR = "Cursors\\Ink"'));
});
