/** RIFF chunk, padded with one byte when its size is odd. */
function chunk(id, data) {
  const head = Buffer.alloc(8);
  head.write(id, 0, 'ascii');
  head.writeUInt32LE(data.length, 4);
  return Buffer.concat(data.length & 1 ? [head, data, Buffer.alloc(1)] : [head, data]);
}

/**
 * Encodes an animated .ani cursor (RIFF ACON).
 * @param {Buffer[]} frames complete .cur files, one per frame
 * @param {{jiffies:number}} opts duration of one frame in 1/60 s
 */
export function encodeAni(frames, { jiffies }) {
  const anih = Buffer.alloc(36);
  anih.writeUInt32LE(36, 0);
  anih.writeUInt32LE(frames.length, 4);
  anih.writeUInt32LE(frames.length, 8);
  anih.writeUInt32LE(jiffies, 28);
  anih.writeUInt32LE(1, 32);
  const fram = Buffer.concat([Buffer.from('fram', 'ascii'), ...frames.map((f) => chunk('icon', f))]);
  const body = Buffer.concat([Buffer.from('ACON', 'ascii'), chunk('anih', anih), chunk('LIST', fram)]);
  const riff = Buffer.alloc(8);
  riff.write('RIFF', 0, 'ascii');
  riff.writeUInt32LE(body.length, 4);
  return Buffer.concat([riff, body]);
}
