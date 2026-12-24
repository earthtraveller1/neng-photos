import type {
    DocumentOptions,
    EditorDocument,
    Layer,
    LayerOptions,
    LayerText,
    Point,
    Rect,
    StrokeParams
} from '../types';
import {
    applyAdjustments,
    clamp,
    clampRectToDoc,
    BLEND_MODES,
    hexToRgb
} from './pure';

let idCounter = 0;

export function makeId(prefix?: string): string {
    idCounter += 1;
    return (prefix || 'layer') + '-' + Date.now().toString(36) + '-' + idCounter.toString(36) + '-' + Math.random().toString(36).slice(2, 6);
}

export function createCanvas(width: number, height: number): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    return canvas;
}

export function createLayerObject(options: LayerOptions = {}): Layer {
    const canvas = createCanvas(options.width || 1, options.height || 1);
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    return {
        id: options.id || makeId('layer'),
        name: options.name || 'Layer',
        visible: options.visible !== undefined ? !!options.visible : true,
        opacity: options.opacity !== undefined ? options.opacity : 1,
        blendMode: options.blendMode || 'source-over',
        type: options.type === 'text' ? 'text' : 'raster',
        text: options.text || null,
        rev: 0,
        canvas,
        ctx
    };
}

export function createDocument(options: DocumentOptions = {}): EditorDocument {
    const width = Math.max(1, Math.round(options.width || 1000));
    const height = Math.max(1, Math.round(options.height || 700));
    const background = options.background === undefined ? '#ffffff' : options.background;
    const doc: EditorDocument = {
        name: options.name || 'Untitled',
        width,
        height,
        layers: [],
        activeLayerId: null,
        projectId: null,
        layerCounter: background === 'transparent' ? 1 : 0
    };
    const layer = createLayerObject({
        name: background === 'transparent' ? 'Layer 1' : 'Background',
        width,
        height
    });
    if (background !== 'transparent') {
        layer.ctx.fillStyle = background;
        layer.ctx.fillRect(0, 0, width, height);
        layer.rev = 1;
    }
    doc.layers.push(layer);
    doc.activeLayerId = layer.id;
    return doc;
}

export function touchLayer(layer: Layer): void {
    layer.rev += 1;
}

export function stripExtension(name: string): string {
    return String(name || '').replace(/\.[^.]+$/, '');
}

export function blendLabel(value: string): string {
    for (const mode of BLEND_MODES) {
        if (mode.value === value) {
            return mode.label;
        }
    }
    return value;
}

let scratchCtx: CanvasRenderingContext2D | null = null;

function getScratchCtx(): CanvasRenderingContext2D {
    if (!scratchCtx) {
        scratchCtx = createCanvas(16, 16).getContext('2d')!;
    }
    return scratchCtx;
}

function makeFont(text: Pick<LayerText, 'italic' | 'bold' | 'fontSize' | 'fontFamily'>): string {
    return (text.italic ? 'italic ' : '') + (text.bold ? 'bold ' : '') + Math.max(1, text.fontSize) + 'px ' + text.fontFamily;
}

export function measureTextBounds(text: LayerText): Rect {
    const ctx = getScratchCtx();
    ctx.font = makeFont(text);
    const lines = String(text.content == null ? '' : text.content).split('\n');
    const lineHeight = Math.round(text.fontSize * 1.25);
    let maxW = 0;
    for (const line of lines) {
        const measured = ctx.measureText(line || ' ');
        if (measured.width > maxW) {
            maxW = measured.width;
        }
    }
    return {
        x: text.x,
        y: text.y,
        w: Math.max(6, Math.ceil(maxW)),
        h: Math.max(lineHeight, lines.length * lineHeight)
    };
}

export function rasterizeTextLayer(layer: Layer): void {
    const text = layer.text;
    if (!text) {
        return;
    }
    const ctx = layer.ctx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
    ctx.font = makeFont(text);
    ctx.textBaseline = 'top';
    ctx.fillStyle = text.color;
    const lines = String(text.content == null ? '' : text.content).split('\n');
    const lineHeight = Math.round(text.fontSize * 1.25);
    for (let i = 0; i < lines.length; i++) {
        if (lines[i]) {
            ctx.fillText(lines[i], text.x, text.y + i * lineHeight);
        }
    }
    ctx.restore();
    text.bounds = measureTextBounds(text);
}

export function contentBounds(layer: Layer): Rect | null {
    const width = layer.canvas.width;
    const height = layer.canvas.height;
    if (width <= 0 || height <= 0) {
        return null;
    }
    const data = layer.ctx.getImageData(0, 0, width, height).data;
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < height; y++) {
        const row = y * width;
        for (let x = 0; x < width; x++) {
            if (data[(row + x) * 4 + 3] !== 0) {
                if (x < minX) { minX = x; }
                if (x > maxX) { maxX = x; }
                if (y < minY) { minY = y; }
                if (y > maxY) { maxY = y; }
            }
        }
    }
    if (maxX < 0) {
        return null;
    }
    return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

export function drawDab(ctx: CanvasRenderingContext2D, x: number, y: number, p: StrokeParams): void {
    const radius = Math.max(0.5, p.size / 2);
    ctx.save();
    if (p.clip) {
        ctx.beginPath();
        ctx.rect(p.clip.x, p.clip.y, p.clip.w, p.clip.h);
        ctx.clip();
    }
    ctx.globalAlpha = clamp(p.opacity, 0, 1);
    ctx.globalCompositeOperation = p.erase ? 'destination-out' : 'source-over';
    if (p.hardness >= 0.999) {
        ctx.fillStyle = p.erase ? '#000000' : p.hex;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
    } else {
        const inner = Math.max(0, radius * clamp(p.hardness, 0, 1));
        const grad = ctx.createRadialGradient(x, y, inner, x, y, radius);
        if (p.erase) {
            grad.addColorStop(0, 'rgba(0,0,0,1)');
            grad.addColorStop(1, 'rgba(0,0,0,0)');
        } else {
            grad.addColorStop(0, 'rgba(' + p.rgb + ',1)');
            grad.addColorStop(1, 'rgba(' + p.rgb + ',0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}

export function strokeDabs(ctx: CanvasRenderingContext2D, from: Point, to: Point, p: StrokeParams): void {
    const spacing = Math.max(1, p.size * 0.12);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 0.01) {
        return;
    }
    const steps = Math.max(1, Math.ceil(dist / spacing));
    for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        drawDab(ctx, from.x + dx * t, from.y + dy * t, p);
    }
}

export interface ShapeOptions {
    fill: boolean;
    stroke: boolean;
    strokeWidth: number;
    lineWidth: number;
    fillColor: string;
    strokeColor: string;
    clip: Rect | null;
    constrain?: boolean;
}

export function drawShape(
    ctx: CanvasRenderingContext2D,
    shape: 'rect' | 'ellipse' | 'line',
    start: Point,
    end: Point,
    opts: ShapeOptions
): void {
    let x = Math.min(start.x, end.x);
    let y = Math.min(start.y, end.y);
    let w = Math.abs(end.x - start.x);
    let h = Math.abs(end.y - start.y);
    ctx.save();
    if (opts.clip) {
        ctx.beginPath();
        ctx.rect(opts.clip.x, opts.clip.y, opts.clip.w, opts.clip.h);
        ctx.clip();
    }
    if (shape === 'line') {
        let ex = end.x;
        let ey = end.y;
        if (opts.constrain) {
            const dx = ex - start.x;
            const dy = ey - start.y;
            const len = Math.sqrt(dx * dx + dy * dy);
            let angle = Math.atan2(dy, dx);
            angle = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
            ex = start.x + Math.cos(angle) * len;
            ey = start.y + Math.sin(angle) * len;
        }
        ctx.strokeStyle = opts.strokeColor;
        ctx.lineWidth = Math.max(1, opts.lineWidth);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
    } else {
        if (opts.constrain) {
            const size = Math.max(w, h);
            x = end.x < start.x ? start.x - size : start.x;
            y = end.y < start.y ? start.y - size : start.y;
            w = size;
            h = size;
        }
        if (shape === 'ellipse') {
            ctx.beginPath();
            ctx.ellipse(x + w / 2, y + h / 2, Math.max(0, w / 2), Math.max(0, h / 2), 0, 0, Math.PI * 2);
            if (opts.fill) {
                ctx.fillStyle = opts.fillColor;
                ctx.fill();
            }
            if (opts.stroke) {
                ctx.strokeStyle = opts.strokeColor;
                ctx.lineWidth = Math.max(1, opts.strokeWidth);
                ctx.stroke();
            }
        } else {
            if (opts.fill) {
                ctx.fillStyle = opts.fillColor;
                ctx.fillRect(x, y, w, h);
            }
            if (opts.stroke) {
                ctx.strokeStyle = opts.strokeColor;
                ctx.lineWidth = Math.max(1, opts.strokeWidth);
                ctx.strokeRect(x, y, w, h);
            }
        }
    }
    ctx.restore();
}

export interface GradientOptions {
    type: 'linear' | 'radial';
    color1: string;
    color2: string;
    toSecondary: boolean;
    width: number;
    height: number;
    clip: Rect | null;
}

export function drawGradientFill(
    ctx: CanvasRenderingContext2D,
    start: Point,
    end: Point,
    opts: GradientOptions
): boolean {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 0.5) {
        return false;
    }
    ctx.save();
    if (opts.clip) {
        ctx.beginPath();
        ctx.rect(opts.clip.x, opts.clip.y, opts.clip.w, opts.clip.h);
        ctx.clip();
    }
    let grad: CanvasGradient;
    if (opts.type === 'radial') {
        grad = ctx.createRadialGradient(start.x, start.y, 0, start.x, start.y, dist);
    } else {
        grad = ctx.createLinearGradient(start.x, start.y, end.x, end.y);
    }
    const c1 = hexToRgb(opts.color1);
    grad.addColorStop(0, 'rgba(' + c1.r + ',' + c1.g + ',' + c1.b + ',1)');
    if (opts.toSecondary) {
        const c2 = hexToRgb(opts.color2);
        grad.addColorStop(1, 'rgba(' + c2.r + ',' + c2.g + ',' + c2.b + ',1)');
    } else {
        grad.addColorStop(1, 'rgba(' + c1.r + ',' + c1.g + ',' + c1.b + ',0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, opts.width, opts.height);
    ctx.restore();
    return true;
}

export function loadImageFile(file: File): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            setTimeout(() => { URL.revokeObjectURL(url); }, 4000);
            resolve(img);
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('Could not load image'));
        };
        img.src = url;
    });
}

export function drawDataUrlToLayer(layer: Layer, dataUrl: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            layer.ctx.drawImage(img, 0, 0);
            resolve();
        };
        img.onerror = () => {
            reject(new Error('Could not decode layer image'));
        };
        img.src = dataUrl;
    });
}

export function buildAdjustedImage(
    origFull: ImageData,
    values: { brightness: number; contrast: number; saturation: number; hue: number; blur: number },
    width: number,
    height: number,
    selection: Rect | null
): ImageData {
    const src = origFull.data;
    let base: Uint8ClampedArray;
    const selRect = selection ? clampRectToDoc(selection, width, height) : null;
    if (selRect && selRect.w > 0 && selRect.h > 0) {
        base = new Uint8ClampedArray(src);
        const region = new Uint8ClampedArray(selRect.w * selRect.h * 4);
        for (let row = 0; row < selRect.h; row++) {
            const startIdx = ((selRect.y + row) * width + selRect.x) * 4;
            region.set(src.subarray(startIdx, startIdx + selRect.w * 4), row * selRect.w * 4);
        }
        applyAdjustments(region, values);
        for (let row2 = 0; row2 < selRect.h; row2++) {
            const dstIdx = ((selRect.y + row2) * width + selRect.x) * 4;
            base.set(region.subarray(row2 * selRect.w * 4, (row2 + 1) * selRect.w * 4), dstIdx);
        }
    } else {
        base = new Uint8ClampedArray(src);
        applyAdjustments(base, values);
    }

    if (values.blur > 0) {
        const canvas1 = createCanvas(width, height);
        canvas1.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(base), width, height), 0, 0);
        const canvas2 = createCanvas(width, height);
        const ctx2 = canvas2.getContext('2d')!;
        ctx2.filter = 'blur(' + values.blur + 'px)';
        ctx2.drawImage(canvas1, 0, 0);
        const blurred = ctx2.getImageData(0, 0, width, height).data;
        if (selection) {
            const out = new Uint8ClampedArray(src);
            const rect = clampRectToDoc(selection, width, height);
            for (let row3 = 0; row3 < rect.h; row3++) {
                const idx3 = ((rect.y + row3) * width + rect.x) * 4;
                out.set(blurred.subarray(idx3, idx3 + rect.w * 4), idx3);
            }
            base = out;
        } else {
            base = new Uint8ClampedArray(blurred);
        }
    }
    return new ImageData(new Uint8ClampedArray(base), width, height);
}
