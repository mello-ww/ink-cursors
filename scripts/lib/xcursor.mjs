/** Xcursor file format (libXcursor): see the "Xcursor" man page, "FILE FORMAT". */
const MAGIC = 'Xcur';
const FILE_HEADER = 16;
const VERSION = 0x00010000;
const TOC_ENTRY = 12;
const IMAGE_TYPE = 0xfffd0002;
const IMAGE_HEADER = 36;
const IMAGE_VERSION = 1;

/**
 * Encodes an Xcursor file. Images are written in the order given; several images with the
 * same nominal size and a delay form an animation.
 * @param {Array<{size:number,width:number,height:number,xhot:number,yhot:number,delay:number,rgba:Buffer}>} images
 *   `rgba`: premultiplied RGBA, row 0 at the top.
 */
export function encodeXcursor(images) {
  const header = Buffer.alloc(FILE_HEADER + TOC_ENTRY * images.length);
  header.write(MAGIC, 0, 'ascii');
  header.writeUInt32LE(FILE_HEADER, 4);
  header.writeUInt32LE(VERSION, 8);
  header.writeUInt32LE(images.length, 12);
  let pos = header.length;
  const chunks = images.map((img, i) => {
    const chunk = Buffer.alloc(IMAGE_HEADER + img.width * img.height * 4);
    [IMAGE_HEADER, IMAGE_TYPE, img.size, IMAGE_VERSION, img.width, img.height, img.xhot, img.yhot, img.delay]
      .forEach((v, k) => chunk.writeUInt32LE(v, k * 4));
    for (let p = 0; p < img.width * img.height; p++) {
      const s = p * 4;
      const d = IMAGE_HEADER + s; // ARGB as a little-endian uint32: bytes B, G, R, A
      chunk[d] = img.rgba[s + 2];
      chunk[d + 1] = img.rgba[s + 1];
      chunk[d + 2] = img.rgba[s];
      chunk[d + 3] = img.rgba[s + 3];
    }
    const e = FILE_HEADER + i * TOC_ENTRY;
    header.writeUInt32LE(IMAGE_TYPE, e);
    header.writeUInt32LE(img.size, e + 4);
    header.writeUInt32LE(pos, e + 8);
    pos += chunk.length;
    return chunk;
  });
  return Buffer.concat([header, ...chunks]);
}

/** Decodes the images of an Xcursor file; throws on an invalid file. */
export function decodeXcursor(buf) {
  if (buf.length < FILE_HEADER || buf.toString('ascii', 0, 4) !== MAGIC) throw new Error('not an Xcursor file (bad magic)');
  const ntoc = buf.readUInt32LE(12);
  const out = [];
  for (let i = 0; i < ntoc; i++) {
    const e = buf.readUInt32LE(4) + i * TOC_ENTRY;
    if (buf.readUInt32LE(e) !== IMAGE_TYPE) continue;
    const pos = buf.readUInt32LE(e + 8);
    const [headerSize, type, size, , width, height, xhot, yhot, delay] =
      Array.from({ length: 9 }, (_, k) => buf.readUInt32LE(pos + k * 4));
    if (headerSize !== IMAGE_HEADER || type !== IMAGE_TYPE) throw new Error(`Xcursor image ${i}: bad chunk header`);
    if (pos + IMAGE_HEADER + width * height * 4 > buf.length) throw new Error(`Xcursor image ${i}: truncated`);
    const argb = new Uint32Array(width * height);
    for (let p = 0; p < argb.length; p++) argb[p] = buf.readUInt32LE(pos + IMAGE_HEADER + p * 4);
    out.push({ size, width, height, xhot, yhot, delay, argb });
  }
  return out;
}
