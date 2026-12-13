"""Loads an Xcursor file with libXcursor at size 32.

Usage: xcursor_load.py FILE [EXPECTED_IMAGES]
Exits 1 if libXcursor cannot load it, or if it does not hold EXPECTED_IMAGES images at that size.
"""
import ctypes
import sys


class XcursorImages(ctypes.Structure):
    _fields_ = [("nimage", ctypes.c_int), ("images", ctypes.c_void_p), ("name", ctypes.c_char_p)]


def main() -> int:
    path = sys.argv[1]
    expected = int(sys.argv[2]) if len(sys.argv) > 2 else None
    lib = ctypes.CDLL("libXcursor.so.1")
    lib.XcursorFilenameLoadImages.restype = ctypes.POINTER(XcursorImages)
    lib.XcursorFilenameLoadImages.argtypes = [ctypes.c_char_p, ctypes.c_int]
    lib.XcursorImagesDestroy.argtypes = [ctypes.POINTER(XcursorImages)]
    images = lib.XcursorFilenameLoadImages(path.encode(), 32)
    if not images:
        print(f"{path}: libXcursor could not load it")
        return 1
    n = images.contents.nimage
    lib.XcursorImagesDestroy(images)
    if n < 1 or (expected is not None and n != expected):
        print(f"{path}: {n} images at size 32, expected {expected or 'at least 1'}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
