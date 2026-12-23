'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const pure = require('../public/js/pure.js');

function pixelBuffer(width, height, rgba) {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < data.length; i += 4) {
        data[i] = rgba[0];
        data[i + 1] = rgba[1];
        data[i + 2] = rgba[2];
        data[i + 3] = rgba[3];
    }
    return data;
}

function setPixel(data, width, x, y, rgba) {
    const i = (y * width + x) * 4;
    data[i] = rgba[0];
    data[i + 1] = rgba[1];
    data[i + 2] = rgba[2];
    data[i + 3] = rgba[3];
}

function getPixel(data, width, x, y) {
    const i = (y * width + x) * 4;
    return [data[i], data[i + 1], data[i + 2], data[i + 3]];
}

function makePngDataUrl() {
    return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
}

function makeDocument(overrides = {}) {
    return {
        width: 640,
        height: 480,
        activeLayerId: 'layer-1',
        thumbnail: makePngDataUrl(),
        layers: [
            {
                id: 'layer-1',
                name: 'Background',
                visible: true,
                opacity: 1,
                blendMode: 'source-over',
                type: 'raster',
                dataUrl: makePngDataUrl(),
                text: null
            }
        ],
        ...overrides
    };
}

test('hex and rgb conversions round-trip', () => {
    assert.deepEqual(pure.hexToRgb('#ff8000'), { r: 255, g: 128, b: 0 });
    assert.deepEqual(pure.hexToRgb('#abc'), { r: 170, g: 187, b: 204 });
    assert.equal(pure.rgbToHex(255, 128, 0), '#ff8000');
    assert.equal(pure.rgbToHex(300, -5, 16), '#ff0010');
    assert.deepEqual(pure.hexToRgb('not-a-color'), { r: 0, g: 0, b: 0 });
});

test('HSL conversion round-trips primary colors', () => {
    const samples = [
        [255, 0, 0],
        [0, 255, 0],
        [0, 0, 255],
        [128, 64, 200],
        [250, 240, 230],
        [10, 20, 30]
    ];
    for (const [r, g, b] of samples) {
        const hsl = pure.rgbToHsl(r, g, b);
        const rgb = pure.hslToRgb(hsl.h, hsl.s, hsl.l);
        assert.ok(Math.abs(rgb.r - r) <= 1, `red channel for ${r},${g},${b}`);
        assert.ok(Math.abs(rgb.g - g) <= 1, `green channel for ${r},${g},${b}`);
        assert.ok(Math.abs(rgb.b - b) <= 1, `blue channel for ${r},${g},${b}`);
    }
});

test('applyAdjustments changes brightness, contrast, saturation and hue', () => {
    const bright = new Uint8ClampedArray([100, 100, 100, 255]);
    pure.applyAdjustments(bright, { brightness: 20, contrast: 0, saturation: 0, hue: 0 });
    assert.ok(bright[0] > 100);

    const dark = new Uint8ClampedArray([100, 100, 100, 255]);
    pure.applyAdjustments(dark, { brightness: -20, contrast: 0, saturation: 0, hue: 0 });
    assert.ok(dark[0] < 100);

    const gray = new Uint8ClampedArray([200, 50, 50, 255]);
    pure.applyAdjustments(gray, { brightness: 0, contrast: 0, saturation: -100, hue: 0 });
    assert.equal(gray[0], gray[1]);
    assert.equal(gray[1], gray[2]);

    const hueShifted = new Uint8ClampedArray([255, 0, 0, 255]);
    pure.applyAdjustments(hueShifted, { brightness: 0, contrast: 0, saturation: 0, hue: 120 });
    assert.ok(hueShifted[1] > 200, 'red shifted by 120 degrees should be green');
    assert.ok(hueShifted[0] < 40);

    const untouched = new Uint8ClampedArray([10, 20, 30, 0]);
    pure.applyAdjustments(untouched, { brightness: 50, contrast: 50, saturation: 50, hue: 90 });
    assert.deepEqual(Array.from(untouched), [10, 20, 30, 0]);
});

test('pixel filters invert, grayscale and sepia', () => {
    const inverted = new Uint8ClampedArray([10, 200, 255, 255, 5, 5, 5, 0]);
    pure.invertPixels(inverted);
    assert.deepEqual(Array.from(inverted.slice(0, 4)), [245, 55, 0, 255]);
    assert.deepEqual(Array.from(inverted.slice(4)), [5, 5, 5, 0], 'transparent pixels stay untouched');

    const gray = new Uint8ClampedArray([255, 0, 0, 255]);
    pure.grayscalePixels(gray);
    assert.equal(gray[0], gray[1]);
    assert.equal(gray[1], gray[2]);
    assert.ok(gray[0] > 70 && gray[0] < 85);

    const sepia = new Uint8ClampedArray([100, 100, 100, 255]);
    pure.sepiaPixels(sepia);
    assert.ok(sepia[0] > sepia[2], 'sepia pushes red above blue');
});

test('floodFill fills a bounded region and stops at borders', () => {
    const width = 5;
    const height = 5;
    const data = pixelBuffer(width, height, [255, 255, 255, 255]);
    // Vertical wall of black pixels in column 2.
    for (let y = 0; y < height; y++) {
        setPixel(data, width, 2, y, [0, 0, 0, 255]);
    }
    const filled = pure.floodFill(data, width, height, 0, 0, { r: 255, g: 0, b: 0, a: 255 }, 0, null);
    assert.equal(filled, 10, '5x2 white pixels on the left side are filled');
    assert.deepEqual(getPixel(data, width, 1, 1), [255, 0, 0, 255]);
    assert.deepEqual(getPixel(data, width, 2, 1), [0, 0, 0, 255], 'wall is untouched');
    assert.deepEqual(getPixel(data, width, 3, 1), [255, 255, 255, 255], 'right side is untouched');
});

test('floodFill respects tolerance and fills anti-aliased regions', () => {
    const width = 4;
    const height = 1;
    const data = new Uint8ClampedArray([
        100, 100, 100, 255,
        105, 100, 100, 255,
        120, 100, 100, 255,
        200, 200, 200, 255
    ]);
    const count = pure.floodFill(data, width, height, 0, 0, { r: 0, g: 0, b: 255, a: 255 }, 8, null);
    assert.equal(count, 2);
    assert.deepEqual(getPixel(data, width, 0, 0), [0, 0, 255, 255]);
    assert.deepEqual(getPixel(data, width, 1, 0), [0, 0, 255, 255]);
    assert.deepEqual(getPixel(data, width, 2, 0), [120, 100, 100, 255]);
});

test('floodFill handles transparent areas, selection limits and no-op clicks', () => {
    const width = 6;
    const height = 4;
    const data = new Uint8ClampedArray(width * height * 4); // fully transparent
    const count = pure.floodFill(data, width, height, 1, 1, { r: 10, g: 20, b: 30, a: 255 }, 0, { x: 0, y: 0, w: 3, h: 2 });
    assert.equal(count, 6, 'only the 3x2 selection is filled');
    assert.deepEqual(getPixel(data, width, 2, 1), [10, 20, 30, 255]);
    assert.deepEqual(getPixel(data, width, 3, 1), [0, 0, 0, 0], 'outside selection untouched');
    assert.deepEqual(getPixel(data, width, 2, 2), [0, 0, 0, 0]);

    const outside = pure.floodFill(data, width, height, 5, 3, { r: 1, g: 2, b: 3, a: 255 }, 0, { x: 0, y: 0, w: 3, h: 2 });
    assert.equal(outside, 0, 'clicking outside the selection does nothing');

    const noop = pure.floodFill(data, width, height, 0, 0, { r: 10, g: 20, b: 30, a: 255 }, 0, null);
    assert.equal(noop, 0, 'filling with the existing color fills nothing');

    assert.equal(pure.floodFill(data, width, height, -1, 0, { r: 0, g: 0, b: 0, a: 255 }, 0, null), 0);
    assert.equal(pure.floodFill(data, width, height, 99, 99, { r: 0, g: 0, b: 0, a: 255 }, 0, null), 0);
});

test('floodFill only fills the contiguous region', () => {
    const width = 3;
    const height = 1;
    const data = new Uint8ClampedArray([
        255, 255, 255, 255,
        0, 0, 0, 255,
        255, 255, 255, 255
    ]);
    const count = pure.floodFill(data, width, height, 0, 0, { r: 255, g: 0, b: 0, a: 255 }, 0, null);
    assert.equal(count, 1);
    assert.deepEqual(getPixel(data, width, 2, 0), [255, 255, 255, 255]);
});

test('rect helpers normalize and clamp to document bounds', () => {
    assert.deepEqual(pure.normalizeRect({ x: 10, y: 20 }, { x: 4, y: 6 }), { x: 4, y: 6, w: 6, h: 14 });
    assert.deepEqual(pure.clampRectToDoc({ x: -5, y: -5, w: 20, h: 20 }, 10, 10), { x: 0, y: 0, w: 10, h: 10 });
    assert.deepEqual(pure.clampRectToDoc({ x: 8, y: 8, w: 20, h: 20 }, 10, 10), { x: 8, y: 8, w: 2, h: 2 });
    assert.deepEqual(pure.clampRectToDoc({ x: 20, y: 20, w: 5, h: 5 }, 10, 10), { x: 10, y: 10, w: 0, h: 0 });
});

test('validateProjectPayload accepts a valid project', () => {
    const result = pure.validateProjectPayload({ name: '  My Project  ', document: makeDocument() });
    assert.equal(result.ok, true);
    assert.equal(result.value.name, 'My Project');
    assert.equal(result.value.id, null);
    assert.equal(result.value.document.layers.length, 1);
    assert.equal(result.value.document.layers[0].name, 'Background');
});

test('validateProjectPayload accepts text layers and ids', () => {
    const doc = makeDocument({
        layers: [
            {
                id: 'text-1',
                name: 'Title',
                visible: true,
                opacity: 0.5,
                blendMode: 'multiply',
                type: 'text',
                dataUrl: makePngDataUrl(),
                text: {
                    content: 'Hello\nWorld',
                    x: 10,
                    y: 20,
                    fontSize: 48,
                    fontFamily: 'Arial, sans-serif',
                    bold: true,
                    italic: false,
                    color: '#123abc'
                }
            }
        ],
        activeLayerId: 'text-1'
    });
    const result = pure.validateProjectPayload({ id: 'abcd1234', name: 'Text doc', document: doc });
    assert.equal(result.ok, true);
    assert.equal(result.value.id, 'abcd1234');
    assert.equal(result.value.document.layers[0].text.content, 'Hello\nWorld');
});

test('validateProjectPayload rejects malformed payloads', () => {
    const cases = [
        [null, /JSON object/],
        [{ document: makeDocument() }, /name is required/],
        [{ name: 'x', document: null }, /Document is required/],
        [{ name: 'x', document: makeDocument({ width: 0 }) }, /dimensions/],
        [{ name: 'x', document: makeDocument({ width: 5000 }) }, /dimensions/],
        [{ name: 'x', document: makeDocument({ width: 10.5 }) }, /dimensions/],
        [{ name: 'x', document: makeDocument({ layers: [] }) }, /layers/],
        [{ name: 'x', document: makeDocument({ layers: new Array(101).fill(0).map((_, i) => ({ ...makeDocument().layers[0], id: 'l' + i })) }) }, /layers/],
        [{ name: 'x', document: makeDocument({ layers: [{ ...makeDocument().layers[0], opacity: 2 }] }) }, /opacity/],
        [{ name: 'x', document: makeDocument({ layers: [{ ...makeDocument().layers[0], blendMode: 'bogus' }] }) }, /blend mode/],
        [{ name: 'x', document: makeDocument({ layers: [{ ...makeDocument().layers[0], visible: 'yes' }] }) }, /visibility/],
        [{ name: 'x', document: makeDocument({ layers: [{ ...makeDocument().layers[0], dataUrl: 'data:text/html;base64,AAAA' }] }) }, /PNG pixel data/],
        [{ name: 'x', document: makeDocument({ layers: [{ ...makeDocument().layers[0], id: 'dup' }, { ...makeDocument().layers[0], id: 'dup' }] }) }, /unique/],
        [{ name: 'x', document: makeDocument({ layers: [{ ...makeDocument().layers[0], type: 'text', text: { content: 'hi', x: 0, y: 0, fontSize: 0, fontFamily: 'Arial', color: '#000000' } }] }) }, /font size/],
        [{ name: 'x', document: makeDocument({ layers: [{ ...makeDocument().layers[0], type: 'text', text: { content: 'hi', x: 0, y: 0, fontSize: 20, fontFamily: 'Arial', color: 'red' } }] }) }, /text color/],
        [{ name: 'x', document: makeDocument({ layers: [{ ...makeDocument().layers[0], type: 'text', text: null }] }) }, /text settings/],
        [{ name: 'x', document: makeDocument({ thumbnail: 'javascript:alert(1)' }) }, /thumbnail/],
        [{ name: 'x', id: 'BAD ID!', document: makeDocument() }, /project id/]
    ];
    for (const [payload, pattern] of cases) {
        const result = pure.validateProjectPayload(payload);
        assert.equal(result.ok, false, `expected rejection for ${JSON.stringify(payload).slice(0, 80)}`);
        assert.match(result.error, pattern);
    }
});

test('validateProjectPayload rejects unknown layer type and missing layer id duplicates', () => {
    const doc = makeDocument({ layers: [{ ...makeDocument().layers[0], type: 'smart' }] });
    assert.equal(pure.validateProjectPayload({ name: 'x', document: doc }).ok, false);
});
