import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { build } from '../build.mjs';

const onWindows = process.platform === 'win32';
let dir;
before(async () => {
  if (!onWindows) return;
  dir = mkdtempSync(join(tmpdir(), 'ink-win-'));
  await build(dir, { extras: false });
});

test('Windows loads every cursor (LoadCursorFromFile)', { skip: !onWindows && 'Windows only' }, () => {
  const ps = `
Add-Type -Namespace InkT -Name U -MemberDefinition '[DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern System.IntPtr LoadCursorFromFile(string f); [DllImport("user32.dll")] public static extern bool DestroyCursor(System.IntPtr h);'
Get-ChildItem -LiteralPath $env:INK_DIR -File | Where-Object { $_.Extension -in '.cur','.ani' } | ForEach-Object {
  $h = [InkT.U]::LoadCursorFromFile($_.FullName)
  if ($h -eq [IntPtr]::Zero) { 'FAIL ' + $_.Name } else { [void][InkT.U]::DestroyCursor($h); 'OK ' + $_.Name }
}`;
  const out = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], {
    env: { ...process.env, INK_DIR: dir }, encoding: 'utf8',
  });
  const lines = out.trim().split(/\r?\n/);
  const expected = readdirSync(dir).filter((f) => /\.(cur|ani)$/.test(f)).length;
  assert.equal(lines.length, expected, out);
  assert.deepEqual(lines.filter((l) => l.startsWith('FAIL')), []);
});
