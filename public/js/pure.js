/*
 * Neng Pure — framework-free image/math helpers used by both the browser
 * application and the Node.js test suite / server-side validation.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.NengPure = factory();
    }
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    var BLEND_MODES = [
        { value: 'source-over', label: 'Normal' },
        { value: 'multiply', label: 'Multiply' },
        { value: 'screen', label: 'Screen' },
        { value: 'overlay', label: 'Overlay' },
        { value: 'darken', label: 'Darken' },
        { value: 'lighten', label: 'Lighten' },
        { value: 'color-dodge', label: 'Color Dodge' },
        { value: 'color-burn', label: 'Color Burn' },
        { value: 'hard-light', label: 'Hard Light' },
        { value: 'soft-light', label: 'Soft Light' },
        { value: 'difference', label: 'Difference' },
        { value: 'exclusion', label: 'Exclusion' },
        { value: 'hue', label: 'Hue' },
        { value: 'saturation', label: 'Saturation' },
        { value: 'color', label: 'Color' },
        { value: 'luminosity', label: 'Luminosity' }
    ];

    var BLEND_MODE_VALUES = BLEND_MODES.map(function (mode) {
        return mode.value;
    });

    var MAX_DIMENSION = 4096;
    var MAX_LAYERS = 100;
    var MAX_NAME_LENGTH = 80;

    function clamp(value, min, max) {
        return Math.min(max, Math.max(min, value));
    }

    function round(value, digits) {
        var factor = Math.pow(10, digits == null ? 2 : digits);
        return Math.round(value * factor) / factor;
    }

    function hexToRgb(hex) {
        if (typeof hex !== 'string') {
            return { r: 0, g: 0, b: 0 };
        }
        var value = hex.trim().replace(/^#/, '');
        if (value.length === 3) {
            value = value[0] + value[0] + value[1] + value[1] + value[2] + value[2];
        }
        if (!/^[0-9a-fA-F]{6}$/.test(value)) {
            return { r: 0, g: 0, b: 0 };
        }
        var num = parseInt(value, 16);
        return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
    }

    function rgbToHex(r, g, b) {
        function part(v) {
            var n = clamp(Math.round(v), 0, 255);
            return (n < 16 ? '0' : '') + n.toString(16);
        }
        return '#' + part(r) + part(g) + part(b);
    }

    function rgbToHsl(r, g, b) {
        r /= 255;
        g /= 255;
        b /= 255;
        var max = Math.max(r, g, b);
        var min = Math.min(r, g, b);
        var h = 0;
        var s = 0;
        var l = (max + min) / 2;
        var d = max - min;
        if (d !== 0) {
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            if (max === r) {
                h = ((g - b) / d + (g < b ? 6 : 0));
            } else if (max === g) {
                h = (b - r) / d + 2;
            } else {
                h = (r - g) / d + 4;
            }
            h *= 60;
        }
        return { h: h, s: s, l: l };
    }

    function hslToRgb(h, s, l) {
        h = ((h % 360) + 360) % 360;
        s = clamp(s, 0, 1);
        l = clamp(l, 0, 1);
        var c = (1 - Math.abs(2 * l - 1)) * s;
        var hp = h / 60;
        var x = c * (1 - Math.abs((hp % 2) - 1));
        var r1 = 0;
        var g1 = 0;
        var b1 = 0;
        if (hp < 1) {
            r1 = c; g1 = x;
        } else if (hp < 2) {
            r1 = x; g1 = c;
        } else if (hp < 3) {
            g1 = c; b1 = x;
        } else if (hp < 4) {
            g1 = x; b1 = c;
        } else if (hp < 5) {
            r1 = x; b1 = c;
        } else {
            r1 = c; b1 = x;
        }
        var m = l - c / 2;
        return {
            r: clamp(Math.round((r1 + m) * 255), 0, 255),
            g: clamp(Math.round((g1 + m) * 255), 0, 255),
            b: clamp(Math.round((b1 + m) * 255), 0, 255)
        };
    }

    /**
     * Applies brightness / contrast / saturation / hue adjustments to a raw
     * RGBA buffer in place. Ranges: brightness -100..100, contrast -100..100,
     * saturation -100..100, hue -180..180 (degrees).
     */
    function applyAdjustments(data, options) {
        var opts = options || {};
        var brightness = Number(opts.brightness) || 0;
        var contrast = Number(opts.contrast) || 0;
        var saturation = Number(opts.saturation) || 0;
        var hue = Number(opts.hue) || 0;

        if (!brightness && !contrast && !saturation && !hue) {
            return data;
        }

        var offset = brightness * 2.55;
        var c = clamp(contrast, -100, 100) * 2.55;
        var factor = (259 * (c + 255)) / (255 * (259 - c));
        var satFactor = 1 + saturation / 100;
        var useHsl = saturation !== 0 || hue !== 0;

        for (var i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) {
                continue;
            }
            var r = data[i];
            var g = data[i + 1];
            var b = data[i + 2];

            if (brightness !== 0 || contrast !== 0) {
                r = factor * (r + offset - 128) + 128;
                g = factor * (g + offset - 128) + 128;
                b = factor * (b + offset - 128) + 128;
            }

            if (useHsl) {
                var hsl = rgbToHsl(clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255));
                var rgb = hslToRgb(hsl.h + hue, clamp(hsl.s * satFactor, 0, 1), hsl.l);
                r = rgb.r;
                g = rgb.g;
                b = rgb.b;
            }

            data[i] = clamp(Math.round(r), 0, 255);
            data[i + 1] = clamp(Math.round(g), 0, 255);
            data[i + 2] = clamp(Math.round(b), 0, 255);
        }
        return data;
    }

    function invertPixels(data) {
        for (var i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) {
                continue;
            }
            data[i] = 255 - data[i];
            data[i + 1] = 255 - data[i + 1];
            data[i + 2] = 255 - data[i + 2];
        }
        return data;
    }

    function grayscalePixels(data) {
        for (var i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) {
                continue;
            }
            var gray = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
            data[i] = gray;
            data[i + 1] = gray;
            data[i + 2] = gray;
        }
        return data;
    }

    function sepiaPixels(data) {
        for (var i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) {
                continue;
            }
            var r = data[i];
            var g = data[i + 1];
            var b = data[i + 2];
            data[i] = clamp(Math.round(0.393 * r + 0.769 * g + 0.189 * b), 0, 255);
            data[i + 1] = clamp(Math.round(0.349 * r + 0.686 * g + 0.168 * b), 0, 255);
            data[i + 2] = clamp(Math.round(0.272 * r + 0.534 * g + 0.131 * b), 0, 255);
        }
        return data;
    }

    function normalizeRect(a, b) {
        var x1 = Math.min(a.x, b.x);
        var y1 = Math.min(a.y, b.y);
        var x2 = Math.max(a.x, b.x);
        var y2 = Math.max(a.y, b.y);
        return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
    }

    function clampRectToDoc(rect, docWidth, docHeight) {
        var x1 = clamp(Math.round(rect.x), 0, docWidth);
        var y1 = clamp(Math.round(rect.y), 0, docHeight);
        var x2 = clamp(Math.round(rect.x + rect.w), 0, docWidth);
        var y2 = clamp(Math.round(rect.y + rect.h), 0, docHeight);
        return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
    }

    /**
     * Scanline flood fill on an RGBA pixel buffer. Mutates `data` in place.
     * `color` is {r,g,b,a}. `selection` is an optional {x,y,w,h} rectangle that
     * limits where the fill may spread. Returns the number of pixels filled.
     */
    function floodFill(data, width, height, startX, startY, color, tolerance, selection) {
        startX = Math.floor(startX);
        startY = Math.floor(startY);
        var tol = Math.max(0, Math.min(255, Number(tolerance) || 0));
        if (startX < 0 || startY < 0 || startX >= width || startY >= height) {
            return 0;
        }

        var bounds = { x: 0, y: 0, w: width, h: height };
        if (selection) {
            bounds = {
                x: clamp(Math.floor(selection.x), 0, width),
                y: clamp(Math.floor(selection.y), 0, height),
                w: 0,
                h: 0
            };
            bounds.w = clamp(Math.floor(selection.x + selection.w), 0, width) - bounds.x;
            bounds.h = clamp(Math.floor(selection.y + selection.h), 0, height) - bounds.y;
            if (bounds.w <= 0 || bounds.h <= 0) {
                return 0;
            }
            if (startX < bounds.x || startY < bounds.y ||
                startX >= bounds.x + bounds.w || startY >= bounds.y + bounds.h) {
                return 0;
            }
        }

        var startIndex = (startY * width + startX) * 4;
        var target = [data[startIndex], data[startIndex + 1], data[startIndex + 2], data[startIndex + 3]];
        var fill = [
            clamp(Math.round(color.r), 0, 255),
            clamp(Math.round(color.g), 0, 255),
            clamp(Math.round(color.b), 0, 255),
            clamp(color.a == null ? 255 : Math.round(color.a), 0, 255)
        ];

        function matches(px, py) {
            var idx = (py * width + px) * 4;
            return Math.abs(data[idx] - target[0]) <= tol &&
                Math.abs(data[idx + 1] - target[1]) <= tol &&
                Math.abs(data[idx + 2] - target[2]) <= tol &&
                Math.abs(data[idx + 3] - target[3]) <= tol;
        }

        if (Math.abs(target[0] - fill[0]) === 0 && Math.abs(target[1] - fill[1]) === 0 &&
            Math.abs(target[2] - fill[2]) === 0 && Math.abs(target[3] - fill[3]) === 0) {
            return 0;
        }

        var visited = new Uint8Array(width * height);
        var stack = [[startX, startY]];
        var minX = bounds.x;
        var maxX = bounds.x + bounds.w - 1;
        var minY = bounds.y;
        var maxY = bounds.y + bounds.h - 1;
        var filled = 0;

        while (stack.length) {
            var point = stack.pop();
            var sx = point[0];
            var sy = point[1];
            if (sx < minX || sx > maxX || sy < minY || sy > maxY) {
                continue;
            }
            if (visited[sy * width + sx] || !matches(sx, sy)) {
                continue;
            }
            var left = sx;
            while (left > minX && !visited[sy * width + left - 1] && matches(left - 1, sy)) {
                left--;
            }
            var right = sx;
            while (right < maxX && !visited[sy * width + right + 1] && matches(right + 1, sy)) {
                right++;
            }
            for (var x = left; x <= right; x++) {
                visited[sy * width + x] = 1;
                var idx = (sy * width + x) * 4;
                data[idx] = fill[0];
                data[idx + 1] = fill[1];
                data[idx + 2] = fill[2];
                data[idx + 3] = fill[3];
                filled++;
                if (sy > minY) {
                    var up = (sy - 1) * width + x;
                    if (!visited[up] && matches(x, sy - 1)) {
                        stack.push([x, sy - 1]);
                    }
                }
                if (sy < maxY) {
                    var down = (sy + 1) * width + x;
                    if (!visited[down] && matches(x, sy + 1)) {
                        stack.push([x, sy + 1]);
                    }
                }
            }
        }
        return filled;
    }

    function isDataUrlImage(value) {
        return typeof value === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=\s]+$/.test(value);
    }

    function validateLayer(layer, index) {
        var label = 'Layer ' + (index + 1);
        if (!layer || typeof layer !== 'object' || Array.isArray(layer)) {
            return label + ' is not an object.';
        }
        if (typeof layer.name !== 'string' || !layer.name.trim() || layer.name.length > 120) {
            return label + ' needs a name between 1 and 120 characters.';
        }
        if (typeof layer.visible !== 'boolean') {
            return label + ' has an invalid visibility flag.';
        }
        if (typeof layer.opacity !== 'number' || !isFinite(layer.opacity) || layer.opacity < 0 || layer.opacity > 1) {
            return label + ' has an invalid opacity (expected 0..1).';
        }
        if (BLEND_MODE_VALUES.indexOf(layer.blendMode) === -1) {
            return label + ' uses an unknown blend mode.';
        }
        if (layer.type !== 'raster' && layer.type !== 'text') {
            return label + ' has an unknown type.';
        }
        if (!isDataUrlImage(layer.dataUrl)) {
            return label + ' is missing valid PNG pixel data.';
        }
        if (layer.type === 'text') {
            var text = layer.text;
            if (!text || typeof text !== 'object') {
                return label + ' is a text layer without text settings.';
            }
            if (typeof text.content !== 'string' || text.content.length > 5000) {
                return label + ' has invalid text content.';
            }
            if (typeof text.x !== 'number' || typeof text.y !== 'number' || !isFinite(text.x) || !isFinite(text.y)) {
                return label + ' has invalid text position.';
            }
            if (typeof text.fontSize !== 'number' || !(text.fontSize > 0) || text.fontSize > 1000) {
                return label + ' has an invalid font size.';
            }
            if (typeof text.fontFamily !== 'string' || !text.fontFamily.trim() || text.fontFamily.length > 200) {
                return label + ' has an invalid font family.';
            }
            if (typeof text.color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(text.color)) {
                return label + ' has an invalid text color.';
            }
        }
        return null;
    }

    /**
     * Validates a project payload sent to the backend. Returns
     * { ok: true, value: { name, document } } or { ok: false, error }.
     */
    function validateProjectPayload(payload) {
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
            return { ok: false, error: 'Request body must be a JSON object.' };
        }
        if (typeof payload.name !== 'string' || !payload.name.trim()) {
            return { ok: false, error: 'Project name is required.' };
        }
        var name = payload.name.trim().slice(0, MAX_NAME_LENGTH);
        if (payload.id != null && !/^[a-z0-9-]{4,64}$/.test(String(payload.id))) {
            return { ok: false, error: 'Invalid project id.' };
        }
        var doc = payload.document;
        if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
            return { ok: false, error: 'Document is required.' };
        }
        if (!Number.isInteger(doc.width) || !Number.isInteger(doc.height) ||
            doc.width < 1 || doc.height < 1 || doc.width > MAX_DIMENSION || doc.height > MAX_DIMENSION) {
            return { ok: false, error: 'Document dimensions must be integers between 1 and ' + MAX_DIMENSION + '.' };
        }
        if (!Array.isArray(doc.layers) || doc.layers.length < 1 || doc.layers.length > MAX_LAYERS) {
            return { ok: false, error: 'Document must contain between 1 and ' + MAX_LAYERS + ' layers.' };
        }
        var ids = Object.create(null);
        for (var i = 0; i < doc.layers.length; i++) {
            var error = validateLayer(doc.layers[i], i);
            if (error) {
                return { ok: false, error: error };
            }
            var id = doc.layers[i].id;
            if (id != null) {
                if (typeof id !== 'string' || ids[id]) {
                    return { ok: false, error: 'Layer ids must be unique strings.' };
                }
                ids[id] = true;
            }
        }
        if (doc.thumbnail != null) {
            if (typeof doc.thumbnail !== 'string' || doc.thumbnail.length > 2000000) {
                return { ok: false, error: 'Document thumbnail is invalid.' };
            }
            if (doc.thumbnail !== '' && !/^data:image\/(png|jpeg|webp);base64,/.test(doc.thumbnail)) {
                return { ok: false, error: 'Document thumbnail is invalid.' };
            }
        }
        var activeLayerId = doc.activeLayerId;
        if (activeLayerId != null && typeof activeLayerId !== 'string') {
            return { ok: false, error: 'Document active layer id is invalid.' };
        }
        return {
            ok: true,
            value: {
                id: payload.id || null,
                name: name,
                document: {
                    width: doc.width,
                    height: doc.height,
                    activeLayerId: activeLayerId == null ? null : activeLayerId,
                    layers: doc.layers.map(function (layer) {
                        return {
                            id: layer.id,
                            name: layer.name.trim(),
                            visible: layer.visible,
                            opacity: layer.opacity,
                            blendMode: layer.blendMode,
                            type: layer.type,
                            dataUrl: layer.dataUrl,
                            text: layer.type === 'text' ? {
                                content: layer.text.content,
                                x: layer.text.x,
                                y: layer.text.y,
                                fontSize: layer.text.fontSize,
                                fontFamily: layer.text.fontFamily,
                                bold: !!layer.text.bold,
                                italic: !!layer.text.italic,
                                color: layer.text.color
                            } : null
                        };
                    }),
                    thumbnail: doc.thumbnail || ''
                }
            }
        };
    }

    return {
        BLEND_MODES: BLEND_MODES,
        BLEND_MODE_VALUES: BLEND_MODE_VALUES,
        MAX_DIMENSION: MAX_DIMENSION,
        MAX_LAYERS: MAX_LAYERS,
        clamp: clamp,
        round: round,
        hexToRgb: hexToRgb,
        rgbToHex: rgbToHex,
        rgbToHsl: rgbToHsl,
        hslToRgb: hslToRgb,
        applyAdjustments: applyAdjustments,
        invertPixels: invertPixels,
        grayscalePixels: grayscalePixels,
        sepiaPixels: sepiaPixels,
        normalizeRect: normalizeRect,
        clampRectToDoc: clampRectToDoc,
        floodFill: floodFill,
        isDataUrlImage: isDataUrlImage,
        validateProjectPayload: validateProjectPayload
    };
});
