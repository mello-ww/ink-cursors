import { Resvg } from '@resvg/resvg-js';

/**
 * Renders an SVG to RGBA pixels, row 0 at the top. Straight alpha by default (Windows cursors);
 * with `premultiplied: true`, resvg's premultiplied pixels as-is (Xcursor).
 */
export function renderSvg(svg, size, { premultiplied = false } = {}) {
  const r = new Resvg(svg, { fitTo: { mode: 'width', value: size }, background: 'rgba(0,0,0,0)' }).render();
  const rgba = Buffer.from(r.pixels); // resvg returns premultiplied alpha
  if (premultiplied) return { width: r.width, height: r.height, rgba };
  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3];
    if (a > 0 && a < 255) {
      for (let k = 0; k < 3; k++) rgba[i + k] = Math.min(255, Math.round((rgba[i + k] * 255) / a));
    }
  }
  return { width: r.width, height: r.height, rgba };
}

/** Renders an SVG to PNG (for the preview sheet and inspection). */
export function renderPng(svg, size) {
  return new Resvg(svg, { fitTo: { mode: 'width', value: size }, background: 'rgba(0,0,0,0)' }).render().asPng();
}

/** Returns `count` variants where the id="spin" group is rotated around (16,16). */
export function spinFrames(svg, count) {
  const re = /id="spin"/;
  if (!re.test(svg)) throw new Error('element id="spin" not found');
  return Array.from({ length: count }, (_, i) =>
    svg.replace(re, `id="spin" transform="rotate(${(i * 360) / count} 16 16)"`));
}
