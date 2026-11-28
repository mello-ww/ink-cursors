# Ink

A minimal cursor pack for Windows 11. Every cursor is a small graphite dot with a thin
white outline and a soft shadow, so it stays readable on light and dark backgrounds.

![The 17 Ink cursors on a light and a dark background](docs/demo.svg)

- 17 cursors covering every role in Windows' Mouse Properties
- Sharp at any scaling: each cursor holds 32, 48, 64, 96 and 128 px images
- 2 animated cursors (Busy, Working in Background): 24 frames, 1.2 s per turn
- The click point is always the centre of the dot

## Install

1. Download [**Ink.zip**](https://github.com/mello-ww/ink-cursors/releases/latest/download/Ink.zip) and extract it.
2. Right-click `install.inf` → **Install**
   (on Windows 11: **Show more options** → **Install**), then accept the administrator prompt.
3. Press <kbd>Win</kbd>+<kbd>R</kbd>, run `main.cpl`, and open the **Pointers** tab.
4. Under **Scheme**, choose **Ink**, then click **Apply**.

Installing only adds Ink to the list; your cursors change at step 4.
On the same tab, untick **Enable pointer shadow**: Ink already draws its own.

To uninstall, pick **Windows Default** and click **Apply**, select **Ink** again and click
**Delete**, then remove `C:\Windows\Cursors\Ink`.

## Build from source

Requires Node.js 22 or later.

```sh
npm install
npm run build    # SVG sources → dist/Ink, plus docs/demo.svg and preview/preview.html
npm run verify   # reads the built files back: headers, sizes, hotspots, frames
npm test
```

| Path | Contents |
|---|---|
| `src/svg/` | one SVG source per cursor (32 × 32 grid, hotspot at 16,16) |
| `src/roles.json` | cursor → file, registry key, hotspot, animated or not |
| `scripts/lib/` | SVG rendering, `.cur` / `.ani` encoders, `install.inf` and demo generators |
| `dist/Ink/` | the ready-to-install pack |

To change a cursor, edit its SVG and run `npm run build`.

## License

[MIT](LICENSE)
