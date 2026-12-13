# Ink

A minimal cursor theme for Windows 11 and Linux (Hyprland). Every cursor is a small graphite
dot with a thin white outline and a soft shadow, so it stays readable on light and dark backgrounds.

![The Ink cursors on a light and a dark background](docs/demo.svg)

- Windows: 17 cursors covering every role in Mouse Properties
- Linux: 22 shapes plus their aliases, covering every name of the Wayland cursor-shape protocol,
  as one theme that is both hyprcursor (SVG, sharp at any scale) and Xcursor
- 2 animated cursors (Busy, Working in Background): 24 frames, 1.2 s per turn
- The click point is always the centre of the dot

## Install on Windows

1. Download [**Ink.zip**](https://github.com/mello-ww/ink-cursors/releases/latest/download/Ink.zip) and extract it.
2. Right-click `install.inf` → **Install**
   (on Windows 11: **Show more options** → **Install**), then accept the administrator prompt.
3. Press <kbd>Win</kbd>+<kbd>R</kbd>, run `main.cpl`, and open the **Pointers** tab.
4. Under **Scheme**, choose **Ink**, then click **Apply**.

Installing only adds Ink to the list; your cursors change at step 4.
On the same tab, untick **Enable pointer shadow**: Ink already draws its own.

To uninstall, pick **Windows Default** and click **Apply**, select **Ink** again and click
**Delete**, then remove `C:\Windows\Cursors\Ink`.

## Install on Linux (Hyprland)

Download [**Ink-linux.tar.gz**](https://github.com/mello-ww/ink-cursors/releases/latest/download/Ink-linux.tar.gz) and extract it into your icons folder:

```sh
mkdir -p ~/.local/share/icons
tar -xzf Ink-linux.tar.gz -C ~/.local/share/icons
```

Then add to `hyprland.conf`:

```
env = HYPRCURSOR_THEME,Ink
env = HYPRCURSOR_SIZE,32
env = XCURSOR_THEME,Ink
env = XCURSOR_SIZE,32
```

so that Hyprland (hyprcursor) and apps that draw their own cursor (Xcursor, XWayland) agree.
For GTK apps and shells that read GNOME settings:

```sh
gsettings set org.gnome.desktop.interface cursor-theme Ink
gsettings set org.gnome.desktop.interface cursor-size 32
```

To switch without logging out: `hyprctl setcursor Ink 32`.

Size 32 matches the dot size of Windows at 100%. Size 24, the usual Linux default, also works
and makes the dot about 25% smaller. The theme falls back to Adwaita for any name it does not cover.

To uninstall, remove `~/.local/share/icons/Ink` and the lines above.

## Build from source

Requires Node.js 22 or later.

```sh
npm install
npm run build    # SVG sources → dist/Ink and dist/Ink-linux.tar.gz, plus docs/demo.svg
npm run verify   # reads the built files back: headers, sizes, hotspots, frames, aliases
npm test
```

| Path | Contents |
|---|---|
| `src/svg/` | one SVG source per cursor (32 × 32 grid, hotspot at 16,16) |
| `src/roles.json` | Windows: cursor → file, registry key, hotspot, animated or not |
| `src/linux.json` | Linux: shape → SVG, aliases, animated or not |
| `scripts/lib/` | SVG rendering, `.cur` / `.ani` / Xcursor encoders, zip and tar writers, theme and demo generators |
| `dist/Ink/` | the ready-to-install Windows pack |
| `dist/Ink-linux.tar.gz` | the ready-to-install Linux theme |

To change a cursor, edit its SVG and run `npm run build`.

## License

[MIT](LICENSE)
