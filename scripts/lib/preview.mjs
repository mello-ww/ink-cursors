import { renderPng, spinFrames } from './render.mjs';

const BACKGROUNDS = ['#F1EFE8', '#FFFFFF', '#E6F1FB', '#2C2C2A', '#1A1A19', '#3C3489'];
const FRAMES = 24;
const FRAME_MS = 50; // 3 jiffies = 1/20 s

const png = (svg, size) => `data:image/png;base64,${renderPng(svg, size).toString('base64')}`;

/**
 * Standalone HTML preview sheet: every cursor on 6 backgrounds, at 32 and 64 px.
 * Hovering a row switches the browser to the real .cur (static cursors only).
 */
export function buildPreview(roles, built) {
  const anim = {};
  const rows = roles.map((r) => {
    let img32;
    let img64;
    if (r.animated) {
      const frames = spinFrames(r.source, FRAMES);
      anim[r.file] = { s32: frames.map((f) => png(f, 32)), s64: frames.map((f) => png(f, 64)) };
      img32 = anim[r.file].s32[0];
      img64 = anim[r.file].s64[0];
    } else {
      img32 = png(r.source, 32);
      img64 = png(r.source, 64);
    }
    const cursor = r.animated
      ? `url(${img32}) 16 16, auto`
      : `url(data:image/x-icon;base64,${built[r.file].toString('base64')}) 16 16, auto`;
    const cells = BACKGROUNDS.map((bg) => `<td style="background:${bg}">
          <img src="${img32}" width="32" height="32" alt="" data-anim="${r.animated ? r.file : ''}" data-size="s32">
          <img src="${img64}" width="64" height="64" alt="" data-anim="${r.animated ? r.file : ''}" data-size="s64">
        </td>`).join('');
    return `<tr style="cursor:${cursor}">
        <th scope="row"><span class="label">${r.label}</span><code>${r.file}${r.animated ? '.ani' : '.cur'}</code></th>
        ${cells}
      </tr>`;
  });

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Ink - cursor preview</title>
<style>
  :root { color-scheme: light dark; --fg: #1A1A19; --muted: #5F5E5A; --line: #D3D1C7; --bg: #FAFAF8; }
  @media (prefers-color-scheme: dark) { :root { --fg: #F1EFE8; --muted: #B4B2A9; --line: #444441; --bg: #1F1F1E; } }
  body { margin: 0; padding: 32px; font: 15px/1.5 "Segoe UI Variable", "Segoe UI", system-ui, sans-serif; color: var(--fg); background: var(--bg); }
  h1 { font-size: 22px; font-weight: 600; margin: 0 0 4px; }
  p { margin: 0 0 24px; color: var(--muted); max-width: 70ch; }
  table { border-collapse: separate; border-spacing: 4px; }
  th { text-align: left; font-weight: 400; padding-right: 16px; white-space: nowrap; }
  th .label { display: block; }
  th code { font-size: 12px; color: var(--muted); }
  td { width: 120px; height: 80px; border-radius: 8px; text-align: center; vertical-align: middle; }
  td img { vertical-align: middle; margin: 0 4px; }
  thead th { font-size: 12px; color: var(--muted); text-align: center; padding: 0; }
</style>
</head>
<body>
<h1>Ink - cursor preview</h1>
<p>All 17 cursors of the pack, at 32 px (actual size at 100% scaling) and 64 px, on three light and three dark backgrounds. Hover a row to try the cursor in the browser.</p>
<table>
  <thead><tr><th></th>${BACKGROUNDS.map((b) => `<th>${b}</th>`).join('')}</tr></thead>
  <tbody>
      ${rows.join('\n      ')}
  </tbody>
</table>
<script>
  const anim = ${JSON.stringify(anim)};
  let i = 0;
  setInterval(() => {
    i = (i + 1) % ${FRAMES};
    document.querySelectorAll('img[data-anim]:not([data-anim=""])').forEach((img) => {
      img.src = anim[img.dataset.anim][img.dataset.size][i];
    });
  }, ${FRAME_MS});
</script>
</body>
</html>
`;
}
