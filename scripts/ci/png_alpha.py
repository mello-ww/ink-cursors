"""Checks that an 8-bit RGBA PNG (as written by rsvg-convert) has opaque pixels.

Usage: png_alpha.py FILE
Exits 1 if the image is empty (no pixel with alpha > 200) or not 8-bit RGBA.
"""
import struct
import sys
import zlib


def paeth(a: int, b: int, c: int) -> int:
    p = a + b - c
    pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
    return a if pa <= pb and pa <= pc else b if pb <= pc else c


def rows(path: str):
    data = open(path, "rb").read()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError("not a PNG")
    pos, idat, width = 8, b"", 0
    while pos < len(data):
        length, kind = struct.unpack(">I4s", data[pos:pos + 8])
        body = data[pos + 8:pos + 8 + length]
        if kind == b"IHDR":
            width, height, depth, color = struct.unpack(">IIBB", body[:10])
            if depth != 8 or color != 6:
                raise ValueError(f"expected 8-bit RGBA, got depth {depth} colour type {color}")
        elif kind == b"IDAT":
            idat += body
        pos += 12 + length
    raw, stride, prev = zlib.decompress(idat), width * 4, bytearray(width * 4)
    for y in range(len(raw) // (stride + 1)):
        f = raw[y * (stride + 1)]
        line = bytearray(raw[y * (stride + 1) + 1:(y + 1) * (stride + 1)])
        for i in range(stride):
            left = line[i - 4] if i >= 4 else 0
            up, ul = prev[i], prev[i - 4] if i >= 4 else 0
            line[i] = (line[i] + (0, left, up, (left + up) // 2, paeth(left, up, ul))[f]) & 255
        yield line
        prev = line


def main() -> int:
    try:
        opaque = sum(1 for line in rows(sys.argv[1]) for a in line[3::4] if a > 200)
    except ValueError as e:
        print(f"{sys.argv[1]}: {e}")
        return 1
    if opaque == 0:
        print(f"{sys.argv[1]}: empty image")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
