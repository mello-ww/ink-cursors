"""Loads the installed "Ink" theme through libhyprcursor, the library Hyprland uses.

Usage: hyprcursor_load.py THEME_DIR
THEME_DIR is the extracted theme folder; it must also be installed in ~/.local/share/icons
so that libhyprcursor finds it by name. For every shape (each .hlc) and a few aliases,
asks libhyprcursor for the cursor at size 32: this parses manifest.hl and meta.hl, resolves
define_override names, and renders the SVGs with librsvg. Exits 1 on any failure.
"""
import ctypes
import ctypes.util
import os
import sys

ALIASES = {"left_ptr": 1, "hand2": 1, "openhand": 1, "dnd-ask": 1, "all-resize": 1, "watch": 24}
ANIMATED = {"progress": 24, "wait": 24}


class StyleInfo(ctypes.Structure):
    _fields_ = [("size", ctypes.c_uint)]


def main() -> int:
    theme_dir = sys.argv[1]
    theme = os.path.basename(os.path.normpath(theme_dir))
    lib = ctypes.CDLL(ctypes.util.find_library("hyprcursor") or "libhyprcursor.so")
    lib.hyprcursor_manager_create.restype = ctypes.c_void_p
    lib.hyprcursor_manager_create.argtypes = [ctypes.c_char_p]
    lib.hyprcursor_manager_valid.argtypes = [ctypes.c_void_p]
    lib.hyprcursor_load_theme_style.argtypes = [ctypes.c_void_p, StyleInfo]
    lib.hyprcursor_get_cursor_image_data.restype = ctypes.POINTER(ctypes.c_void_p)
    lib.hyprcursor_get_cursor_image_data.argtypes = [
        ctypes.c_void_p, ctypes.c_char_p, StyleInfo, ctypes.POINTER(ctypes.c_int)]
    lib.hyprcursor_cursor_image_data_free.argtypes = [ctypes.POINTER(ctypes.c_void_p), ctypes.c_int]

    manager = lib.hyprcursor_manager_create(theme.encode())
    if not manager or not lib.hyprcursor_manager_valid(manager):
        print(f"libhyprcursor did not find a valid theme named {theme}")
        return 1
    style = StyleInfo(32)
    if not lib.hyprcursor_load_theme_style(manager, style):
        print("libhyprcursor could not load the theme at size 32")
        return 1

    shapes = sorted(f[:-4] for f in os.listdir(os.path.join(theme_dir, "hyprcursors")) if f.endswith(".hlc"))
    wanted = {**{s: ANIMATED.get(s, 1) for s in shapes}, **ALIASES}
    fail = 0
    for name, expected in wanted.items():
        count = ctypes.c_int(0)
        data = lib.hyprcursor_get_cursor_image_data(manager, name.encode(), style, ctypes.byref(count))
        if not data or count.value != expected:
            print(f"FAIL {name}: {count.value} images, expected {expected}")
            fail = 1
        if data:
            lib.hyprcursor_cursor_image_data_free(data, count.value)
    print(f"{len(wanted)} names loaded through libhyprcursor ({len(shapes)} shapes)")
    return fail


if __name__ == "__main__":
    sys.exit(main())
