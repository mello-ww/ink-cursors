import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { renderSvg, renderPng, spinFrames } from './lib/render.mjs';
import { encodeCur } from './lib/cur.mjs';
import { encodeAni } from './lib/ani.mjs';
import { buildInf } from './lib/inf.mjs';
import { buildPreview } from './lib/preview.mjs';
import { buildDemo } from './lib/demo.mjs';
import { buildLinuxTheme } from './lib/linux.mjs';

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

/** Linux shapes from src/linux.json, each with its SVG source. */
export function loadLinuxShapes() {
  const shapes = JSON.parse(readFileSync(join(SRC, 'linux.json'), 'utf8'));
  return shapes.map((s) => ({ ...s, source: readFileSync(join(SRC, 'svg', s.svg), 'utf8') }));
}

/** Cursors shown in the README demo: the 17 Windows roles, then the Linux-only shapes. */
export function demoCursors(roles, shapes) {
  return [
    ...roles.map((r) => ({ label: r.label, source: r.source, animated: r.animated, linuxOnly: false, id: r.file })),
    ...shapes.filter((s) => s.linuxOnly).map((s) => ({ label: s.label, source: s.source, animated: s.animated, linuxOnly: true, id: s.name })),
  ];
}

export const outName = (r) => r.file + (r.animated ? '.ani' : '.cur');

function curFromSvg(svg, hotspot) {
  return encodeCur(SIZES.map((size) => ({
    ...(size >= PNG_FROM ? { width: size, height: size, png: renderPng(svg, size) } : renderSvg(svg, size)),
    hotspot: hotspot.map((h) => Math.round((h * size) / 32)),
  })));
}

/**
 * Builds the Windows pack into outDir; with linuxOut, also writes the Linux theme archive there;
 * with extras, also writes build/png, preview/preview.html and docs/demo.svg.
 */
export async function build(outDir, { extras = true, linuxOut } = {}) {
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
  if (linuxOut) writeFileSync(linuxOut, buildLinuxTheme(loadLinuxShapes()));

  if (extras) {
    for (const size of SIZES) {
      const dir = join(ROOT, 'build', 'png', String(size));
      mkdirSync(dir, { recursive: true });
      for (const r of roles) writeFileSync(join(dir, `${r.file}.png`), renderPng(r.source, size));
    }
    mkdirSync(join(ROOT, 'preview'), { recursive: true });
    writeFileSync(join(ROOT, 'preview', 'preview.html'), buildPreview(roles, built));
    writeFileSync(join(ROOT, 'docs', 'demo.svg'), buildDemo(demoCursors(roles, loadLinuxShapes())));
  }
  return roles.length;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = join(ROOT, 'dist', 'Ink');
  const linuxOut = join(ROOT, 'dist', 'Ink-linux.tar.gz');
  const n = await build(out, { linuxOut });
  console.log(`${n} cursors written to ${out}`);
  console.log(`Linux theme written to ${linuxOut}`);
}
