# Neng Photos

A compact, browser-based Photoshop clone built with React 18 (loaded from local
vendored UMD builds), browser-compiled JSX via Babel standalone, a plain Node.js
+ Express backend, and no build step.

## Running

```bash
npm install
npm start
# open http://localhost:3000
```

Environment variables:

- `PORT` — HTTP port (default `3000`).
- `NENG_DATA_DIR` — where saved projects are stored (default `./data`).

## Features

- **Documents**: New Document presets, transparent / white / color background,
  open images from disk (scaled above 2400px for performance), place images via
  file picker or drag-and-drop, export PNG or JPEG.
- **Layers**: unlimited layers with visibility, opacity, 16 blend modes,
  reorder, duplicate, rename (double-click), delete, merge down, flatten, and
  live thumbnails. Text layers stay editable until painted on or transformed.
- **Tools**: Move, rectangular marquee selection, soft/hard brush, eraser,
  paint bucket (tolerance + selection aware), linear/radial gradient, shapes
  (rectangle, ellipse, line), text, crop, hand, zoom, eyedropper.
- **Adjustments & filters**: live-preview brightness, contrast, saturation,
  hue and blur; invert, grayscale, sepia; flips and 90°/180° rotations.
- **History**: 20-step undo/redo covering pixels, layers, crops, resizes,
  adjustments, text, and layer properties. Unchanged layer pixel buffers are
  shared between snapshots.
- **Projects**: save/open/update/delete layered projects on the server,
  including blend modes, opacity, text layers and thumbnail previews. Stored
  as JSON files under the data directory with atomic writes and strict payload
  validation.
- **View**: wheel zoom around cursor, zoom buttons, fit / 100%, space-drag or
  middle-drag panning, live pointer coordinates.

## Keyboard shortcuts

Press `?` or open **Help → Keyboard Shortcuts** for the full list. Highlights:

| Shortcut | Action |
| --- | --- |
| `V` `M` `B` `E` `G` `R` `I` `U` `O` `L` `T` `C` `H` `Z` | Move, Marquee, Brush, Eraser, Bucket, Gradient, Eyedropper, Rect, Ellipse, Line, Text, Crop, Hand, Zoom |
| `Space` + drag | Temporary hand tool |
| `[` / `]` | Decrease / increase brush size |
| `X` / `D` | Swap / reset primary and secondary colors |
| `Ctrl+Z` / `Ctrl+Shift+Z` | Undo / redo |
| `Ctrl+Shift+N`, `Ctrl+J`, `Ctrl+E` | New layer, duplicate layer, merge down |
| `Delete`, `Alt+Backspace` | Clear area, fill with primary color |
| `Ctrl+U`, `Ctrl+I` | Adjustments, invert |
| `Ctrl+A`, `Ctrl+D` | Select all, deselect |
| `Enter`, `Esc` | Apply crop, cancel crop/gesture/dialog |
| `Ctrl+N`, `Ctrl+O`, `Ctrl+S`, `Ctrl+Shift+S` | New document, open image, save project, save as |
| `Ctrl+=`, `Ctrl+-`, `Ctrl+0`, `Ctrl+1` | Zoom in/out, fit, actual pixels |

## Tests

```bash
npm test
```

Uses Node's built-in test runner:

- `tests/pure.test.js` — color math, adjustments, pixel filters, flood fill,
  rectangle helpers, project payload validation.
- `tests/server.test.js` — static/vendor routes, project CRUD lifecycle,
  validation errors, unsafe project IDs, corrupt files.
- `tests/frontend.test.js` — Babel compilation of the JSX sources, script order
  in `index.html`, and presence of key feature code paths.

## Project layout

- `server.js` — Express app, project API under `/api/projects`, static files,
  vendored React/ReactDOM/Babel routes, SPA fallback.
- `public/index.html` — entry point loading vendor scripts, `pure.js`, then
  `core.jsx` and `app.jsx` as `text/babel` scripts.
- `public/js/pure.js` — pure logic shared by browser, server validation and
  tests (UMD export `window.NengPure` / `module.exports`).
- `public/js/core.jsx` — drawing helpers, modals, menus, icon set, thumbnails;
  exports `window.NengCore`.
- `public/js/app.jsx` — main application state, tools, history, rendering and
  layout.
- `public/styles.css` — dark Photoshop-style UI.
- `tests/` — regression tests.
