/**
 * Demo sheet for the README: a standalone vector SVG where the two animated cursors
 * spin (SMIL), shown on a light and then a dark background.
 */
const COLS = 6;
const CELL_W = 168;
const CELL_H = 124;
const ICON = 64;
const PAD = 24;
const TURN = '1.2s'; // 24 frames x 3 jiffies, same as the .ani files

const PANELS = [
  { name: 'light', bg: '#F1EFE8', text: '#5F5E5A', note: '#8A8880' },
  { name: 'dark', bg: '#1A1A19', text: '#B4B2A9', note: '#7C7A73' },
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Body of a source SVG with prefixed ids, plus a rotation on the #spin group. */
function inner(source, prefix, animated) {
  let body = source.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  body = body.replace(/<title>[\s\S]*?<\/title>\s*/g, '');
  const ids = [...body.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  for (const id of ids) {
    body = body.split(` id="${id}"`).join(` id="${prefix}-${id}"`).split(`url(#${id})`).join(`url(#${prefix}-${id})`);
  }
  if (animated) {
    body = body.replace(
      new RegExp(`(<g id="${prefix}-spin"[^>]*>)`),
      `$1<animateTransform attributeName="transform" type="rotate" from="0 16 16" to="360 16 16" dur="${TURN}" repeatCount="indefinite"/>`,
    );
  }
  return body.trim();
}

/** @param cursors Array<{id, label, source, animated, linuxOnly}> */
export function buildDemo(cursors) {
  const rows = Math.ceil(cursors.length / COLS);
  const panelW = COLS * CELL_W + 2 * PAD;
  const panelH = rows * CELL_H + 2 * PAD;
  const height = PANELS.length * panelH;
  const parts = [];
  PANELS.forEach((p, pi) => {
    const top = pi * panelH;
    parts.push(`<rect x="0" y="${top}" width="${panelW}" height="${panelH}" fill="${p.bg}"/>`);
    cursors.forEach((r, i) => {
      const cx = PAD + (i % COLS) * CELL_W + CELL_W / 2;
      const y = top + PAD + Math.floor(i / COLS) * CELL_H;
      parts.push(
        `<svg x="${cx - ICON / 2}" y="${y + 8}" width="${ICON}" height="${ICON}" viewBox="0 0 32 32" overflow="visible">` +
          inner(r.source, `${p.name}-${r.id}`, r.animated) +
          '</svg>',
        `<text x="${cx}" y="${y + 96}" fill="${p.text}">${esc(r.label)}</text>`,
      );
      if (r.linuxOnly) parts.push(`<text x="${cx}" y="${y + 112}" fill="${p.note}" font-size="10">Linux only</text>`);
    });
  });
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${panelW}" height="${height}" viewBox="0 0 ${panelW} ${height}" ` +
      `font-family="Segoe UI, system-ui, -apple-system, sans-serif" font-size="12" text-anchor="middle">`,
    '<title>Ink cursor pack</title>',
    ...parts,
    '</svg>',
    '',
  ].join('\n');
}
