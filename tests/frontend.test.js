'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

function collectSourceFiles(dir, out = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            collectSourceFiles(full, out);
        } else if (/\.(ts|tsx)$/.test(entry.name)) {
            out.push(full);
        }
    }
    return out;
}

test('index.html loads the built bundle and does not compile JSX in the browser', () => {
    const html = fs.readFileSync(path.join(ROOT, 'public/index.html'), 'utf8');
    assert.match(html, /<script src="\/dist\/app\.js"><\/script>/);
    assert.doesNotMatch(html, /text\/babel|@babel|\.jsx/);
    assert.ok(fs.existsSync(path.join(ROOT, 'public/dist/app.js')), 'run npm run build before tests');
    assert.ok(fs.statSync(path.join(ROOT, 'public/dist/app.js')).size > 100000);
});

test('project uses TypeScript with a real build step', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    assert.match(pkg.scripts.build, /scripts\/build\.mjs/);
    assert.match(pkg.scripts.typecheck, /tsc --noEmit/);
    assert.match(pkg.scripts.test, /typecheck/);
    assert.ok(pkg.devDependencies.typescript);
    assert.ok(pkg.devDependencies.esbuild);
    assert.equal(pkg.dependencies['@babel/standalone'], undefined);

    const tsconfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'tsconfig.json'), 'utf8'));
    assert.equal(tsconfig.compilerOptions.strict, true);
    assert.equal(tsconfig.compilerOptions.jsx, 'react-jsx');

    const files = collectSourceFiles(path.join(ROOT, 'src'));
    assert.ok(files.some((file) => file.endsWith('App.tsx')));
    assert.ok(files.some((file) => file.endsWith('.ts')));
    assert.ok(files.some((file) => file.endsWith('.tsx')));
    assert.equal(fs.existsSync(path.join(ROOT, 'public/js/app.jsx')), false);
    assert.equal(fs.existsSync(path.join(ROOT, 'public/js/core.jsx')), false);
});

test('React UI is split into components and editor modules', () => {
    const components = fs.readdirSync(path.join(ROOT, 'src/components'));
    for (const file of ['TopBar.tsx', 'OptionsBar.tsx', 'Sidebar.tsx', 'Toolbar.tsx', 'ModalHost.tsx', 'StatusBar.tsx']) {
        assert.ok(components.includes(file), `missing component ${file}`);
    }
    const modals = fs.readdirSync(path.join(ROOT, 'src/components/modals'));
    for (const file of ['NewDocModal.tsx', 'SaveModal.tsx', 'OpenProjectModal.tsx', 'ResizeModal.tsx', 'AdjustModal.tsx', 'ShortcutsModal.tsx']) {
        assert.ok(modals.includes(file), `missing modal ${file}`);
    }
    const editor = fs.readdirSync(path.join(ROOT, 'src/editor'));
    for (const file of ['runtime.ts', 'history.ts', 'layers.ts', 'painting.ts', 'text-edit.ts', 'image.ts', 'io.ts', 'view.ts', 'render.ts', 'shortcuts.ts']) {
        assert.ok(editor.includes(file), `missing editor module ${file}`);
    }
});

test('browser source references the key Photoshop-style features', () => {
    const files = collectSourceFiles(path.join(ROOT, 'src'));
    const combined = files.map((file) => fs.readFileSync(file, 'utf8')).join('\n');
    for (const feature of [
        'Layers',
        'blendMode',
        'globalCompositeOperation',
        'fillRect',
        'floodFill',
        'drawGradientFill',
        'drawShape',
        'rasterizeTextLayer',
        'applyCropRect',
        'applyResize',
        'openAdjustments',
        'transformLayer',
        'flip-h',
        'rotate-cw',
        'pushHistory',
        'restoreSnapshot',
        'Export PNG',
        '/api/projects'
    ]) {
        assert.ok(combined.includes(feature), `expected source to include ${feature}`);
    }
    const constants = fs.readFileSync(path.join(ROOT, 'src/lib/constants.ts'), 'utf8');
    for (const tool of ['move', 'marquee', 'brush', 'eraser', 'bucket', 'gradient', 'eyedropper', 'rect', 'ellipse', 'line', 'text', 'crop', 'hand', 'zoom']) {
        assert.match(constants, new RegExp(`id: '${tool}'`), `tool ${tool} should be defined`);
    }
});
