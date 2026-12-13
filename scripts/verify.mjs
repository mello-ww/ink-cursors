import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { readTar } from './lib/tar.mjs';
import { readZip } from './lib/zip.mjs';
import { decodeXcursor } from './lib/xcursor.mjs';
import { XCURSOR_SIZES, FRAME_MS, FRAMES as LINUX_FRAMES } from './lib/linux.mjs';

const SIZES = [32, 48, 64, 96, 128];
const FRAMES = 24;
const JIFFIES = 3;
const MAX_FRAME = 65536;
const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** Checks a .cur file; returns the list of problems. */
function checkCur(buf, name) {
  const errs = [];
  if (buf.readUInt16LE(0) !== 0 || buf.readUInt16LE(2) !== 2) return [`${name}: invalid .cur header`];
  const count = buf.readUInt16LE(4);
  const sizes = [];
  for (let i = 0; i < count; i++) {
    const e = 6 + i * 16;
    const w = buf[e] || 256;
    const h = buf[e + 1] || 256;
    sizes.push(w);
    const hx = buf.readUInt16LE(e + 4);
    const hy = buf.readUInt16LE(e + 6);
    if (hx !== w / 2 || hy !== h / 2) errs.push(`${name}: hotspot ${hx},${hy} instead of ${w / 2},${h / 2} (${w} px)`);
    const off = buf.readUInt32LE(e + 12);
    if (buf.readUInt32LE(off) === 0x474e5089) { // PNG: signature and IHDR dimensions
      if (buf.readUInt32BE(off + 16) !== w || buf.readUInt32BE(off + 20) !== h) errs.push(`${name}: ${w} px PNG has wrong dimensions`);
      continue;
    }
    if (buf.readUInt32LE(off) !== 40 || buf.readInt32LE(off + 8) !== 2 * h || buf.readUInt16LE(off + 14) !== 32) {
      errs.push(`${name}: ${w} px image is not a valid 32-bit DIB`);
      continue;
    }
    const px = off + 40;
    const alpha = (x, y) => buf[px + (y * w + x) * 4 + 3];
    let edge = 0;
    for (let k = 0; k < w; k++) edge += alpha(k, 0) + alpha(k, h - 1) + alpha(0, k) + alpha(w - 1, k);
    if (edge) errs.push(`${name}: non-transparent edge at ${w} px`);
  }
  const want = SIZES.join(',');
  if ([...sizes].sort((a, b) => a - b).join(',') !== want) errs.push(`${name}: sizes ${sizes} instead of ${want}`);
  return errs;
}

/** Checks a .ani file; returns the list of problems. */
function checkAni(buf, name) {
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'ACON') return [`${name}: invalid .ani header`];
  if (buf.readUInt32LE(4) !== buf.length - 8) return [`${name}: inconsistent RIFF size`];
  const errs = [];
  const icons = [];
  const walk = (start, end, inFram) => {
    for (let p = start; p < end; ) {
      const id = buf.toString('ascii', p, p + 4);
      const size = buf.readUInt32LE(p + 4);
      const d = p + 8;
      if (id === 'anih') {
        const n = buf.readUInt32LE(d + 4);
        const rate = buf.readUInt32LE(d + 28);
        if (n !== FRAMES) errs.push(`${name}: ${n} frames instead of ${FRAMES}`);
        if (rate !== JIFFIES) errs.push(`${name}: rate ${rate} instead of ${JIFFIES}`);
      } else if (id === 'LIST' && buf.toString('ascii', d, d + 4) === 'fram') {
        walk(d + 4, d + size, true);
      } else if (id === 'icon' && inFram) {
        if (size >= MAX_FRAME) errs.push(`${name}: frame of ${size} bytes (Windows rejects frames above ~128 KB; limit set to ${MAX_FRAME})`);
        icons.push(buf.subarray(d, Math.min(d + size, buf.length)));
      }
      p = d + size + (size & 1);
    }
  };
  walk(12, buf.length, false);
  if (icons.length !== FRAMES) errs.push(`${name}: ${icons.length} images in fram instead of ${FRAMES}`);
  icons.forEach((ic, i) => errs.push(...checkCur(ic, `${name} frame ${i}`)));
  return errs;
}

/** Reads back the built pack and returns the list of errors (empty when all is well). */
export function verifyDist(dir) {
  const roles = JSON.parse(readFileSync(join(ROOT, 'src', 'roles.json'), 'utf8'));
  const errs = [];
  for (const r of roles) {
    const name = r.file + (r.animated ? '.ani' : '.cur');
    const p = join(dir, name);
    if (!existsSync(p)) { errs.push(`${name}: missing file`); continue; }
    const buf = readFileSync(p);
    errs.push(...(r.animated ? checkAni(buf, name) : checkCur(buf, name)));
  }
  for (const f of ['install.inf', 'README.txt']) if (!existsSync(join(dir, f))) errs.push(`${f}: missing file`);
  return errs;
}

/** Reads back the Linux theme archive and returns the list of errors (empty when all is well). */
export function verifyLinux(tarGzPath, theme = 'Ink') {
  if (!existsSync(tarGzPath)) return [`${tarGzPath}: missing file`];
  let entries;
  try {
    entries = readTar(gunzipSync(readFileSync(tarGzPath)));
  } catch (e) {
    return [`${tarGzPath}: ${e.message}`];
  }
  const shapes = JSON.parse(readFileSync(join(ROOT, 'src', 'linux.json'), 'utf8'));
  const byName = new Map(entries.map((e) => [e.name, e]));
  const errs = [];
  for (const f of ['index.theme', 'manifest.hl']) if (byName.get(`${theme}/${f}`)?.type !== 'file') errs.push(`${f}: missing file`);
  for (const s of shapes) {
    const frames = s.animated ? LINUX_FRAMES : 1;
    const cur = byName.get(`${theme}/cursors/${s.name}`);
    if (cur?.type !== 'file') {
      errs.push(`cursors/${s.name}: missing file`);
    } else {
      try {
        const imgs = decodeXcursor(cur.data);
        for (const size of XCURSOR_SIZES) {
          const at = imgs.filter((i) => i.size === size);
          if (at.length !== frames) errs.push(`cursors/${s.name}: ${at.length} images at ${size} px instead of ${frames}`);
          for (const i of at) {
            if (i.width !== size || i.height !== size) errs.push(`cursors/${s.name}: ${size} px image is ${i.width}x${i.height}`);
            if (i.xhot !== size / 2 || i.yhot !== size / 2) errs.push(`cursors/${s.name}: hotspot ${i.xhot},${i.yhot} instead of ${size / 2},${size / 2} (${size} px)`);
            if (i.delay !== (s.animated ? FRAME_MS : 0)) errs.push(`cursors/${s.name}: delay ${i.delay} at ${size} px`);
          }
        }
      } catch (e) {
        errs.push(`cursors/${s.name}: ${e.message}`);
      }
    }
    for (const alias of s.aliases) {
      const l = byName.get(`${theme}/cursors/${alias}`);
      if (l?.type !== 'symlink' || l.target !== s.name) errs.push(`cursors/${alias}: missing or wrong link (expected -> ${s.name})`);
    }
    const hlcName = `hyprcursors/${s.name}.hlc`;
    const hlc = byName.get(`${theme}/${hlcName}`);
    if (hlc?.type !== 'file') {
      errs.push(`${hlcName}: missing file`);
      continue;
    }
    try {
      const files = readZip(hlc.data);
      const meta = files.get('meta.hl')?.toString('utf8');
      if (!meta) throw new Error('no meta.hl');
      const sizes = [...meta.matchAll(/^define_size = 0, ([^,\n]+)/gm)].map((m) => m[1]);
      if (sizes.length !== frames) errs.push(`${hlcName}: ${sizes.length} images instead of ${frames}`);
      for (const img of sizes) if (!files.has(img)) errs.push(`${hlcName}: ${img} listed but missing`);
      for (const alias of s.aliases) if (!meta.includes(`define_override = ${alias}\n`)) errs.push(`${hlcName}: no override for ${alias}`);
    } catch (e) {
      errs.push(`${hlcName}: ${e.message}`);
    }
  }
  return errs;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = join(ROOT, 'dist', 'Ink');
  const linux = join(ROOT, 'dist', 'Ink-linux.tar.gz');
  const errs = [...verifyDist(dir), ...verifyLinux(linux)];
  if (errs.length) {
    console.error(errs.join('\n'));
    console.error(`${errs.length} problem(s)`);
    process.exit(1);
  }
  console.log(`OK: ${dir} and ${linux} are valid`);
}
