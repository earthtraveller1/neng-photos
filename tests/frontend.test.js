'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Babel = require('@babel/standalone');

const ROOT = path.join(__dirname, '..');

function transform(relativePath) {
    const filename = path.join(ROOT, relativePath);
    const source = fs.readFileSync(filename, 'utf8');
    return Babel.transform(source, { presets: ['react'], filename }).code;
}

test('browser JSX sources compile with the same Babel react preset used in index.html', () => {
    for (const file of ['public/js/core.jsx', 'public/js/app.jsx']) {
        const output = transform(file);
        assert.ok(output.length > 1000, `${file} should produce code`);
        assert.doesNotMatch(output, /<[A-Z][A-Za-z]*[\s>]/, `${file} should not contain leftover JSX`);
    }
});

test('index.html loads scripts in dependency order', () => {
    const html = fs.readFileSync(path.join(ROOT, 'public/index.html'), 'utf8');
    const order = [
        '/vendor/react.js',
        '/vendor/react-dom.js',
        '/vendor/babel.min.js',
        '/js/pure.js',
        '/js/core.jsx',
        '/js/app.jsx'
    ];
    let last = -1;
    for (const token of order) {
        const index = html.indexOf(token);
        assert.ok(index > last, `${token} should appear after the previous script`);
        last = index;
    }
    assert.match(html, /<script type="text\/babel" data-presets="react" src="\/js\/core\.jsx"><\/script>/);
    assert.match(html, /<script type="text\/babel" data-presets="react" src="\/js\/app\.jsx"><\/script>/);
});

test('app source references the key Photoshop-style features', () => {
    const app = fs.readFileSync(path.join(ROOT, 'public/js/app.jsx'), 'utf8');
    const core = fs.readFileSync(path.join(ROOT, 'public/js/core.jsx'), 'utf8');
    const combined = app + '\n' + core;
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
    for (const tool of ['move', 'marquee', 'brush', 'eraser', 'bucket', 'gradient', 'eyedropper', 'rect', 'ellipse', 'line', 'text', 'crop', 'hand', 'zoom']) {
        assert.match(core, new RegExp(`id: '${tool}'`), `tool ${tool} should be defined`);
    }
});
