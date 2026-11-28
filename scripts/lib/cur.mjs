/**
 * Encodes a multi-size .cur file.
 * An image with `rgba` is stored as a 32-bit DIB (BGRA, bottom-up rows) plus an all-zero AND mask;
 * an image with `png` is embedded as-is (keeps large sizes small: Windows rejects
 * .ani frames above ~128 KB).
 * @param {Array<{width:number,height:number,rgba?:Buffer,png?:Buffer,hotspot:[number,number]}>} images
 */
export function encodeCur(images) {
  const dibs = images.map((img) => (img.png ? img.png : dib(img)));
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(2, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach((img, i) => {
    const e = 6 + i * 16;
    header[e] = img.width >= 256 ? 0 : img.width;
    header[e + 1] = img.height >= 256 ? 0 : img.height;
    header.writeUInt16LE(img.hotspot[0], e + 4);
    header.writeUInt16LE(img.hotspot[1], e + 6);
    header.writeUInt32LE(dibs[i].length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += dibs[i].length;
  });
  return Buffer.concat([header, ...dibs]);
}

function dib({ width: w, height: h, rgba }) {
  const maskRow = Math.ceil(w / 32) * 4;
  const out = Buffer.alloc(40 + w * h * 4 + maskRow * h);
  out.writeUInt32LE(40, 0);
  out.writeInt32LE(w, 4);
  out.writeInt32LE(h * 2, 8);
  out.writeUInt16LE(1, 12);
  out.writeUInt16LE(32, 14);
  out.writeUInt32LE(0, 16);
  out.writeUInt32LE(w * h * 4 + maskRow * h, 20);
  for (let y = 0; y < h; y++) {
    const dst = 40 + (h - 1 - y) * w * 4;
    for (let x = 0; x < w; x++) {
      const s = (y * w + x) * 4;
      const d = dst + x * 4;
      out[d] = rgba[s + 2];
      out[d + 1] = rgba[s + 1];
      out[d + 2] = rgba[s];
      out[d + 3] = rgba[s + 3];
    }
  }
  return out;
}
