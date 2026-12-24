# Neng Photos

A compact, browser-based Photoshop clone built with React 18 and TypeScript,
bundled ahead of time with esbuild, and served by a TypeScript Express backend.
There is no in-browser JSX compilation and no Babel standalone dependency.

## Running

```bash
npm install
npm start
# open http://localhost:3000
```

`npm start` runs the production build (browser bundle, server bundle, and
shared pure-logic bundle) and then starts the server.

Useful scripts:

- `npm run build` — bundle `src/main.tsx` to `public/dist/app.js`, `src/server.ts`
  to `dist/server.cjs`, and `src/lib/pure.ts` to `dist/pure.cjs` with esbuild.
- `npm run typecheck` — strict TypeScript check (`tsc --noEmit`).
- `npm test` — type-check, build, and run the Node test suite.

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

Uses Node's built-in test runner against the compiled outputs:

- `tests/pure.test.js` — color math, adjustments, pixel filters, flood fill,
  rectangle helpers, project payload validation (`dist/pure.cjs`).
- `tests/server.test.js` — static/built-bundle routes, vendor routes, project
  CRUD lifecycle, validation errors, unsafe project IDs, corrupt files
  (`dist/server.cjs` via the `server.js` compatibility shim).
- `tests/frontend.test.js` — built bundle wiring in `index.html`, TypeScript /
  build-tool configuration, component/module split, and presence of key
  feature code paths in the `src/` tree.

## Project layout

- `src/server.ts` — Express app, project API under `/api/projects`, static
  files, vendor React/ReactDOM routes, SPA fallback.
- `src/main.tsx` — browser entry point mounting the React app.
- `src/App.tsx` — top-level layout wiring the editor hook to UI components.
- `src/hooks/useEditor.ts` — React hook owning the editor runtime instance and
  lifecycle effects (initial render, wheel zoom, selection animation, text
  focus, global keyboard shortcuts).
- `src/editor/` — framework-free editor engine split by concern:
  - `Editor.ts` — typed editor interface shared by all modules.
  - `runtime.ts`, `createEditor.ts` — state, refs, and module composition.
  - `history.ts`, `layers.ts`, `painting.ts`, `text-edit.ts`, `image.ts`,
    `io.ts`, `view.ts`, `render.ts`, `shortcuts.ts`.
- `src/components/` — React UI split into `TopBar`, `MenuBar`, `OptionsBar`,
  `Toolbar`, `Sidebar`, `StatusBar`, `ModalHost`, `ToastList`, `Icon`,
  `RangeControl`, `LayerThumb`, plus `modals/` for each dialog.
- `src/lib/` — `pure.ts` (color math, filters, flood fill, payload validation),
  `constants.ts` (tools, fonts, defaults), `canvas.ts` (canvas/layer/text
  primitives and drawing helpers).
- `src/types.ts` — shared domain types.
- `scripts/build.mjs` — esbuild build for browser, server, and pure bundles.
- `public/index.html` — entry point loading the single built `/dist/app.js`.
- `public/styles.css` — dark Photoshop-style UI.
- `server.js` — compatibility shim re-exporting the built server bundle.
- `tests/` — regression tests.
