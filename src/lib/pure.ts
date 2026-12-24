/*
 * Neng Pure — framework-free image/math helpers used by both the browser
 * application and the Node.js test suite / server-side validation.
 */

export const BLEND_MODES = [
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
] as const;

export type BlendModeValue = typeof BLEND_MODES[number]['value'];

export const BLEND_MODE_VALUES: string[] = BLEND_MODES.map((mode) => mode.value);

export const MAX_DIMENSION = 4096;
export const MAX_LAYERS = 100;
export const MAX_NAME_LENGTH = 80;

export interface Rgb {
    r: number;
    g: number;
    b: number;
}

export interface Hsl {
    h: number;
    s: number;
    l: number;
}

export interface Rgba {
    r: number;
    g: number;
    b: number;
    a?: number;
}

export interface RectLike {
    x: number;
    y: number;
    w: number;
    h: number;
}

export interface AdjustmentOptions {
    brightness?: number;
    contrast?: number;
    saturation?: number;
    hue?: number;
}

export interface RawLayer {
    id?: string;
    name: string;
    visible: boolean;
    opacity: number;
    blendMode: string;
    type: string;
    dataUrl: string;
    text?: {
        content: string;
        x: number;
        y: number;
        fontSize: number;
        fontFamily: string;
        bold?: boolean;
        italic?: boolean;
        color: string;
    } | null;
}

export interface ValidatedDocument {
    width: number;
    height: number;
    activeLayerId: string | null;
    layers: Array<{
        id?: string;
        name: string;
        visible: boolean;
        opacity: number;
        blendMode: string;
        type: string;
        dataUrl: string;
        text: {
            content: string;
            x: number;
            y: number;
            fontSize: number;
            fontFamily: string;
            bold: boolean;
            italic: boolean;
            color: string;
        } | null;
    }>;
    thumbnail: string;
}

export interface ValidatedProject {
    id: string | null;
    name: string;
    document: ValidatedDocument;
}

export type ValidationResult =
    | { ok: true; value: ValidatedProject }
    | { ok: false; error: string };

export function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

export function round(value: number, digits?: number): number {
    const factor = Math.pow(10, digits == null ? 2 : digits);
    return Math.round(value * factor) / factor;
}

export function hexToRgb(hex: unknown): Rgb {
    if (typeof hex !== 'string') {
        return { r: 0, g: 0, b: 0 };
    }
    let value = hex.trim().replace(/^#/, '');
    if (value.length === 3) {
        value = value[0] + value[0] + value[1] + value[1] + value[2] + value[2];
    }
    if (!/^[0-9a-fA-F]{6}$/.test(value)) {
        return { r: 0, g: 0, b: 0 };
    }
    const num = parseInt(value, 16);
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

export function rgbToHex(r: number, g: number, b: number): string {
    function part(v: number): string {
        const n = clamp(Math.round(v), 0, 255);
        return (n < 16 ? '0' : '') + n.toString(16);
    }
    return '#' + part(r) + part(g) + part(b);
}

export function rgbToHsl(r: number, g: number, b: number): Hsl {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;
    const d = max - min;
    if (d !== 0) {
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === r) {
            h = (g - b) / d + (g < b ? 6 : 0);
        } else if (max === g) {
            h = (b - r) / d + 2;
        } else {
            h = (r - g) / d + 4;
        }
        h *= 60;
    }
    return { h, s, l };
}

export function hslToRgb(h: number, s: number, l: number): Rgb {
    h = ((h % 360) + 360) % 360;
    s = clamp(s, 0, 1);
    l = clamp(l, 0, 1);
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const hp = h / 60;
    const x = c * (1 - Math.abs((hp % 2) - 1));
    let r1 = 0;
    let g1 = 0;
    let b1 = 0;
    if (hp < 1) {
        r1 = c;
        g1 = x;
    } else if (hp < 2) {
        r1 = x;
        g1 = c;
    } else if (hp < 3) {
        g1 = c;
        b1 = x;
    } else if (hp < 4) {
        g1 = x;
        b1 = c;
    } else if (hp < 5) {
        r1 = x;
        b1 = c;
    } else {
        r1 = c;
        b1 = x;
    }
    const m = l - c / 2;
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
export function applyAdjustments(data: Uint8ClampedArray, options: AdjustmentOptions): Uint8ClampedArray {
    const opts = options || {};
    const brightness = Number(opts.brightness) || 0;
    const contrast = Number(opts.contrast) || 0;
    const saturation = Number(opts.saturation) || 0;
    const hue = Number(opts.hue) || 0;

    if (!brightness && !contrast && !saturation && !hue) {
        return data;
    }

    const offset = brightness * 2.55;
    const c = clamp(contrast, -100, 100) * 2.55;
    const factor = (259 * (c + 255)) / (255 * (259 - c));
    const satFactor = 1 + saturation / 100;
    const useHsl = saturation !== 0 || hue !== 0;

    for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) {
            continue;
        }
        let r = data[i];
        let g = data[i + 1];
        let b = data[i + 2];

        if (brightness !== 0 || contrast !== 0) {
            r = factor * (r + offset - 128) + 128;
            g = factor * (g + offset - 128) + 128;
            b = factor * (b + offset - 128) + 128;
        }

        if (useHsl) {
            const hsl = rgbToHsl(clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255));
            const rgb = hslToRgb(hsl.h + hue, clamp(hsl.s * satFactor, 0, 1), hsl.l);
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

export function invertPixels(data: Uint8ClampedArray): Uint8ClampedArray {
    for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) {
            continue;
        }
        data[i] = 255 - data[i];
        data[i + 1] = 255 - data[i + 1];
        data[i + 2] = 255 - data[i + 2];
    }
    return data;
}

export function grayscalePixels(data: Uint8ClampedArray): Uint8ClampedArray {
    for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) {
            continue;
        }
        const gray = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
        data[i] = gray;
        data[i + 1] = gray;
        data[i + 2] = gray;
    }
    return data;
}

export function sepiaPixels(data: Uint8ClampedArray): Uint8ClampedArray {
    for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) {
            continue;
        }
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        data[i] = clamp(Math.round(0.393 * r + 0.769 * g + 0.189 * b), 0, 255);
        data[i + 1] = clamp(Math.round(0.349 * r + 0.686 * g + 0.168 * b), 0, 255);
        data[i + 2] = clamp(Math.round(0.272 * r + 0.534 * g + 0.131 * b), 0, 255);
    }
    return data;
}

export function normalizeRect(a: { x: number; y: number }, b: { x: number; y: number }): RectLike {
    const x1 = Math.min(a.x, b.x);
    const y1 = Math.min(a.y, b.y);
    const x2 = Math.max(a.x, b.x);
    const y2 = Math.max(a.y, b.y);
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

export function clampRectToDoc(rect: RectLike, docWidth: number, docHeight: number): RectLike {
    const x1 = clamp(Math.round(rect.x), 0, docWidth);
    const y1 = clamp(Math.round(rect.y), 0, docHeight);
    const x2 = clamp(Math.round(rect.x + rect.w), 0, docWidth);
    const y2 = clamp(Math.round(rect.y + rect.h), 0, docHeight);
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

/**
 * Scanline flood fill on an RGBA pixel buffer. Mutates `data` in place.
 * `color` is {r,g,b,a}. `selection` is an optional {x,y,w,h} rectangle that
 * limits where the fill may spread. Returns the number of pixels filled.
 */
export function floodFill(
    data: Uint8ClampedArray,
    width: number,
    height: number,
    startX: number,
    startY: number,
    color: Rgba,
    tolerance: number,
    selection?: RectLike | null
): number {
    startX = Math.floor(startX);
    startY = Math.floor(startY);
    const tol = Math.max(0, Math.min(255, Number(tolerance) || 0));
    if (startX < 0 || startY < 0 || startX >= width || startY >= height) {
        return 0;
    }

    let bounds: RectLike = { x: 0, y: 0, w: width, h: height };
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

    const startIndex = (startY * width + startX) * 4;
    const target = [data[startIndex], data[startIndex + 1], data[startIndex + 2], data[startIndex + 3]];
    const fill = [
        clamp(Math.round(color.r), 0, 255),
        clamp(Math.round(color.g), 0, 255),
        clamp(Math.round(color.b), 0, 255),
        clamp(color.a == null ? 255 : Math.round(color.a), 0, 255)
    ];

    function matches(px: number, py: number): boolean {
        const idx = (py * width + px) * 4;
        return Math.abs(data[idx] - target[0]) <= tol &&
            Math.abs(data[idx + 1] - target[1]) <= tol &&
            Math.abs(data[idx + 2] - target[2]) <= tol &&
            Math.abs(data[idx + 3] - target[3]) <= tol;
    }

    if (Math.abs(target[0] - fill[0]) === 0 && Math.abs(target[1] - fill[1]) === 0 &&
        Math.abs(target[2] - fill[2]) === 0 && Math.abs(target[3] - fill[3]) === 0) {
        return 0;
    }

    const visited = new Uint8Array(width * height);
    const stack: Array<[number, number]> = [[startX, startY]];
    const minX = bounds.x;
    const maxX = bounds.x + bounds.w - 1;
    const minY = bounds.y;
    const maxY = bounds.y + bounds.h - 1;
    let filled = 0;

    while (stack.length) {
        const point = stack.pop()!;
        const sx = point[0];
        const sy = point[1];
        if (sx < minX || sx > maxX || sy < minY || sy > maxY) {
            continue;
        }
        if (visited[sy * width + sx] || !matches(sx, sy)) {
            continue;
        }
        let left = sx;
        while (left > minX && !visited[sy * width + left - 1] && matches(left - 1, sy)) {
            left--;
        }
        let right = sx;
        while (right < maxX && !visited[sy * width + right + 1] && matches(right + 1, sy)) {
            right++;
        }
        for (let x = left; x <= right; x++) {
            visited[sy * width + x] = 1;
            const idx = (sy * width + x) * 4;
            data[idx] = fill[0];
            data[idx + 1] = fill[1];
            data[idx + 2] = fill[2];
            data[idx + 3] = fill[3];
            filled++;
            if (sy > minY) {
                const up = (sy - 1) * width + x;
                if (!visited[up] && matches(x, sy - 1)) {
                    stack.push([x, sy - 1]);
                }
            }
            if (sy < maxY) {
                const down = (sy + 1) * width + x;
                if (!visited[down] && matches(x, sy + 1)) {
                    stack.push([x, sy + 1]);
                }
            }
        }
    }
    return filled;
}

export function isDataUrlImage(value: unknown): value is string {
    return typeof value === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=\s]+$/.test(value);
}

function validateLayer(layer: RawLayer, index: number): string | null {
    const label = 'Layer ' + (index + 1);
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
        const text = layer.text;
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
export function validateProjectPayload(payload: unknown): ValidationResult {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return { ok: false, error: 'Request body must be a JSON object.' };
    }
    const body = payload as Record<string, any>;
    if (typeof body.name !== 'string' || !body.name.trim()) {
        return { ok: false, error: 'Project name is required.' };
    }
    const name = body.name.trim().slice(0, MAX_NAME_LENGTH);
    if (body.id != null && !/^[a-z0-9-]{4,64}$/.test(String(body.id))) {
        return { ok: false, error: 'Invalid project id.' };
    }
    const doc = body.document;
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
    const ids: Record<string, boolean> = Object.create(null);
    for (let i = 0; i < doc.layers.length; i++) {
        const error = validateLayer(doc.layers[i], i);
        if (error) {
            return { ok: false, error };
        }
        const id = doc.layers[i].id;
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
    const activeLayerId = doc.activeLayerId;
    if (activeLayerId != null && typeof activeLayerId !== 'string') {
        return { ok: false, error: 'Document active layer id is invalid.' };
    }
    return {
        ok: true,
        value: {
            id: body.id || null,
            name,
            document: {
                width: doc.width,
                height: doc.height,
                activeLayerId: activeLayerId == null ? null : activeLayerId,
                layers: doc.layers.map((layer: RawLayer) => ({
                    id: layer.id,
                    name: layer.name.trim(),
                    visible: layer.visible,
                    opacity: layer.opacity,
                    blendMode: layer.blendMode,
                    type: layer.type,
                    dataUrl: layer.dataUrl,
                    text: layer.type === 'text' ? {
                        content: layer.text!.content,
                        x: layer.text!.x,
                        y: layer.text!.y,
                        fontSize: layer.text!.fontSize,
                        fontFamily: layer.text!.fontFamily,
                        bold: !!layer.text!.bold,
                        italic: !!layer.text!.italic,
                        color: layer.text!.color
                    } : null
                })),
                thumbnail: doc.thumbnail || ''
            }
        }
    };
}
