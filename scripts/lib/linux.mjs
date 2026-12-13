import { renderSvg, spinFrames } from './render.mjs';
import { encodeXcursor } from './xcursor.mjs';
import { createZip } from './zip.mjs';
import { createTar, gzipStable } from './tar.mjs';

export const XCURSOR_SIZES = [24, 32, 48, 64, 96];
export const FRAMES = 24;
/** 24 frames x 50 ms = 1.2 s per turn, the same speed as the Windows .ani files. */
export const FRAME_MS = 50;

const COMMENT = 'A minimal dot cursor theme';
const pad = (i) => String(i).padStart(2, '0');

/** The SVG frames of a shape: one source, or 24 rotated copies for an animated shape. */
const framesOf = (s) => (s.animated ? spinFrames(s.source, FRAMES) : [s.source]);

function xcursor(s) {
  const frames = framesOf(s);
  const images = [];
  for (const size of XCURSOR_SIZES) {
    for (const svg of frames) {
      const { width, height, rgba } = renderSvg(svg, size, { premultiplied: true });
      images.push({ size, width, height, xhot: size / 2, yhot: size / 2, delay: s.animated ? FRAME_MS : 0, rgba });
    }
  }
  return encodeXcursor(images);
}

function hlc(s) {
  const files = framesOf(s).map((svg, i) => ({
    name: s.animated ? `${s.name}-${pad(i)}.svg` : `${s.name}.svg`,
    data: Buffer.from(svg, 'utf8'),
  }));
  const meta = [
    'resize_algorithm = bilinear',
    'hotspot_x = 0.5',
    'hotspot_y = 0.5',
    ...s.aliases.map((a) => `define_override = ${a}`),
    ...files.map((f) => `define_size = 0, ${f.name}${s.animated ? `, ${FRAME_MS}` : ''}`),
    '',
  ].join('\n');
  return createZip([{ name: 'meta.hl', data: Buffer.from(meta, 'utf8') }, ...files]);
}

/**
 * The tar entries of the Linux theme: one folder that is both an Xcursor theme
 * (index.theme + cursors/, aliases as relative symlinks) and a hyprcursor theme
 * (manifest.hl + hyprcursors/*.hlc).
 * @param shapes entries of src/linux.json, each with `source` (the SVG text)
 */
export function themeEntries(shapes, { name = 'Ink' } = {}) {
  const file = (path, data) => ({ name: `${name}/${path}`, type: 'file', data: Buffer.from(data) });
  const entries = [
    { name: `${name}/`, type: 'dir' },
    { name: `${name}/cursors/`, type: 'dir' },
    { name: `${name}/hyprcursors/`, type: 'dir' },
    file('index.theme', `[Icon Theme]\nName=${name}\nComment=${COMMENT}\nInherits=Adwaita\n`),
    file('manifest.hl', `name = ${name}\ndescription = ${COMMENT}\nversion = 1.0\ncursors_directory = hyprcursors\n`),
  ];
  for (const s of shapes) {
    entries.push(file(`cursors/${s.name}`, xcursor(s)));
    for (const alias of s.aliases) entries.push({ name: `${name}/cursors/${alias}`, type: 'symlink', target: s.name });
    entries.push(file(`hyprcursors/${s.name}.hlc`, hlc(s)));
  }
  return entries;
}

/** The Linux theme as a reproducible .tar.gz. */
export function buildLinuxTheme(shapes, opts) {
  return gzipStable(createTar(themeEntries(shapes, opts)));
}
