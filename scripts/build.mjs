import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { renderSvg, renderPng, spinFrames } from './lib/render.mjs';
import { encodeCur } from './lib/cur.mjs';
import { encodeAni } from './lib/ani.mjs';
import { buildInf } from './lib/inf.mjs';
import { buildPreview } from './lib/preview.mjs';
import { buildDemo } from './lib/demo.mjs';

export const SIZES = [32, 48, 64, 96, 128];
/** From this size up, images are stored as PNG: an all-DIB .ani frame exceeds the Windows limit. */
export const PNG_FROM = 96;
export const FRAMES = 24;
export const JIFFIES = 3;

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(ROOT, 'src');

export function loadRoles() {
  const roles = JSON.parse(readFileSync(join(SRC, 'roles.json'), 'utf8'));
  return roles.map((r) => ({ ...r, source: readFileSync(join(SRC, 'svg', r.svg), 'utf8') }));
}

export const outName = (r) => r.file + (r.animated ? '.ani' : '.cur');

function curFromSvg(svg, hotspot) {
  return encodeCur(SIZES.map((size) => ({
    ...(size >= PNG_FROM ? { width: size, height: size, png: renderPng(svg, size) } : renderSvg(svg, size)),
    hotspot: hotspot.map((h) => Math.round((h * size) / 32)),
  })));
}

/** Builds the pack into outDir; with extras, also writes build/png, preview/preview.html and docs/demo.svg. */
export async function build(outDir, { extras = true } = {}) {
  const roles = loadRoles();
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const built = {};
  for (const r of roles) {
    const data = r.animated
      ? encodeAni(spinFrames(r.source, FRAMES).map((s) => curFromSvg(s, r.hotspot)), { jiffies: JIFFIES })
      : curFromSvg(r.source, r.hotspot);
    writeFileSync(join(outDir, outName(r)), data);
    built[r.file] = data;
  }
  writeFileSync(join(outDir, 'install.inf'), buildInf(roles));
  writeFileSync(join(outDir, 'README.txt'), readFileSync(join(SRC, 'README.txt')));

  if (extras) {
    for (const size of SIZES) {
      const dir = join(ROOT, 'build', 'png', String(size));
      mkdirSync(dir, { recursive: true });
      for (const r of roles) writeFileSync(join(dir, `${r.file}.png`), renderPng(r.source, size));
    }
    mkdirSync(join(ROOT, 'preview'), { recursive: true });
    writeFileSync(join(ROOT, 'preview', 'preview.html'), buildPreview(roles, built));
    writeFileSync(join(ROOT, 'docs', 'demo.svg'), buildDemo(roles));
  }
  return roles.length;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = join(ROOT, 'dist', 'Ink');
  const n = await build(out);
  console.log(`${n} cursors written to ${out}`);
}
