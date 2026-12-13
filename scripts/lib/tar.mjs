import { gzipSync } from 'node:zlib';

/** Fixed modification time (2026-12-13 00:00 UTC) so archives are reproducible. */
export const MTIME = 1797120000;

const BLOCK = 512;
const TYPES = { file: '0', symlink: '2', dir: '5' };
const MODES = { file: 0o644, symlink: 0o777, dir: 0o755 };
const octal = (n, len) => n.toString(8).padStart(len - 1, '0') + '\0';

function header({ name, type, size, target = '' }) {
  if (Buffer.byteLength(name) > 100 || Buffer.byteLength(target) > 100) throw new Error(`tar: name too long: ${name}`);
  const h = Buffer.alloc(BLOCK);
  h.write(name, 0, 'utf8');
  h.write(octal(MODES[type], 8), 100, 'ascii');
  h.write(octal(0, 8), 108, 'ascii');
  h.write(octal(0, 8), 116, 'ascii');
  h.write(octal(size, 12), 124, 'ascii');
  h.write(octal(MTIME, 12), 136, 'ascii');
  h.write(TYPES[type], 156, 'ascii');
  h.write(target, 157, 'utf8');
  h.write('ustar\0', 257, 'ascii');
  h.write('00', 263, 'ascii');
  h.fill(0x20, 148, 156);
  let sum = 0;
  for (const b of h) sum += b;
  h.write(sum.toString(8).padStart(6, '0') + '\0 ', 148, 'ascii');
  return h;
}

/**
 * Builds a ustar archive, entries sorted by name.
 * @param {Array<{name:string, type:'dir'|'file'|'symlink', data?:Buffer, target?:string}>} entries
 */
export function createTar(entries) {
  const parts = [];
  for (const e of [...entries].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const size = e.type === 'file' ? e.data.length : 0;
    parts.push(header({ ...e, size }));
    if (size) parts.push(e.data, Buffer.alloc((BLOCK - (size % BLOCK)) % BLOCK));
  }
  parts.push(Buffer.alloc(BLOCK * 2));
  return Buffer.concat(parts);
}

/** Reads a ustar archive written by createTar (or any plain ustar); checks header checksums. */
export function readTar(buf) {
  const out = [];
  const str = (at, len) => buf.toString('utf8', at, at + len).replace(/\0.*$/s, '');
  const num = (at, len) => parseInt(str(at, len).trim() || '0', 8);
  for (let p = 0; p + BLOCK <= buf.length; ) {
    if (buf.subarray(p, p + BLOCK).every((b) => b === 0)) break;
    let sum = 0;
    for (let i = 0; i < BLOCK; i++) sum += i >= 148 && i < 156 ? 0x20 : buf[p + i];
    if (sum !== num(p + 148, 8)) throw new Error(`tar: bad header checksum at ${p}`);
    const flag = String.fromCharCode(buf[p + 156]);
    const type = flag === '5' ? 'dir' : flag === '2' ? 'symlink' : 'file';
    const size = num(p + 124, 12);
    const e = { name: str(p, 100), type, mode: num(p + 100, 8), mtime: num(p + 136, 12) };
    if (type === 'symlink') e.target = str(p + 157, 100);
    if (type === 'file') e.data = Buffer.from(buf.subarray(p + BLOCK, p + BLOCK + size));
    out.push(e);
    p += BLOCK + Math.ceil(size / BLOCK) * BLOCK;
  }
  return out;
}

/**
 * gzip with a zero mtime and a fixed OS byte (3, Unix). The header is then fixed everywhere, but
 * the compressed bytes still depend on the zlib build: the output is identical for the same
 * Node/zlib, and the tar inside is identical everywhere.
 */
export function gzipStable(buf) {
  const gz = gzipSync(buf, { level: 9 });
  gz[9] = 3;
  return gz;
}
