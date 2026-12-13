#!/usr/bin/env bash
# Checks the Linux theme archive with the real Linux tools:
#   1. every Xcursor file and alias loads with libXcursor,
#   2. libhyprcursor (what Hyprland uses) loads every shape and alias from the .hlc files,
#   3. librsvg renders every SVG inside the .hlc files to a non-empty image.
# Usage: scripts/ci/check-theme.sh dist/Ink-linux.tar.gz
set -euo pipefail

archive=$(realpath "$1")
here=$(dirname "$(realpath "$0")")
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
tar -xzf "$archive" -C "$work"
theme="$work/Ink"
fail=0

echo "== Xcursor (libXcursor)"
count=0
for f in "$theme"/cursors/*; do
  count=$((count + 1))
  python3 "$here/xcursor_load.py" "$f" || { echo "FAIL $(basename "$f")"; fail=1; }
done
for shape in progress wait; do
  python3 "$here/xcursor_load.py" "$theme/cursors/$shape" 24 || { echo "FAIL $shape is not animated"; fail=1; }
done
echo "$count cursor names checked"

echo "== hyprcursor (libhyprcursor)"
mkdir -p "$HOME/.local/share/icons"
rm -rf "$HOME/.local/share/icons/Ink"
cp -a "$theme" "$HOME/.local/share/icons/"
python3 "$here/hyprcursor_load.py" "$theme" || fail=1

echo "== SVG rendering (librsvg)"
svgs=0
for hlc in "$theme"/hyprcursors/*.hlc; do
  dir="$work/svg/$(basename "$hlc" .hlc)"
  mkdir -p "$dir"
  unzip -q "$hlc" -d "$dir"
  for svg in "$dir"/*.svg; do
    svgs=$((svgs + 1))
    if ! rsvg-convert -w 64 -h 64 "$svg" -o "$svg.png" || ! python3 "$here/png_alpha.py" "$svg.png"; then
      echo "FAIL $(basename "$hlc")/$(basename "$svg")"
      fail=1
    fi
  done
done
echo "$svgs SVG files rendered"

exit "$fail"
