import type { Editor } from './Editor';
import type { AdjustKey, AdjustValues, PixelFilterKind, Rect } from '../types';
import { clampRectToDoc, grayscalePixels, invertPixels, sepiaPixels } from '../lib/pure';
import { buildAdjustedImage, createCanvas, measureTextBounds, touchLayer } from '../lib/canvas';

const ADJUST_KEYS: AdjustKey[] = ['brightness', 'contrast', 'saturation', 'hue', 'blur'];

export function createImageActions(editor: Editor) {
    function applyCropRect(rect?: Rect | null): void {
        const doc = editor.doc;
        const r = clampRectToDoc(rect || editor.cropRect || { x: 0, y: 0, w: 0, h: 0 }, doc.width, doc.height);
        if (!r || r.w < 1 || r.h < 1) {
            editor.toast('Drag a crop area first.');
            return;
        }
        if (r.w === doc.width && r.h === doc.height) {
            cancelCrop();
            return;
        }
        for (const layer of doc.layers) {
            const next = createCanvas(r.w, r.h);
            const nctx = next.getContext('2d', { willReadFrequently: true })!;
            nctx.drawImage(layer.canvas, -r.x, -r.y);
            layer.canvas = next;
            layer.ctx = nctx;
            if (layer.text) {
                layer.text.x -= r.x;
                layer.text.y -= r.y;
                layer.text.bounds = measureTextBounds(layer.text);
            }
            touchLayer(layer);
        }
        doc.width = r.w;
        doc.height = r.h;
        editor.setCropBoth(null);
        editor.setSelectionBoth(null);
        editor.pushHistory('Crop');
        editor.fitView();
        editor.requestRender();
        editor.bump();
        editor.requestOverlay();
    }

    function confirmCrop(): void {
        if (!editor.cropRect) {
            return;
        }
        applyCropRect(editor.cropRect);
    }

    function cancelCrop(): void {
        if (!editor.cropRect) {
            return;
        }
        editor.setCropBoth(null);
        editor.requestOverlay();
        editor.bump();
    }

    function applyResize(newW: number, newH: number): void {
        const doc = editor.doc;
        if (newW === doc.width && newH === doc.height) {
            editor.setModal(null);
            return;
        }
        const oldW = doc.width;
        const oldH = doc.height;
        for (const layer of doc.layers) {
            const next = createCanvas(newW, newH);
            const nctx = next.getContext('2d', { willReadFrequently: true })!;
            nctx.imageSmoothingEnabled = true;
            nctx.imageSmoothingQuality = 'high';
            nctx.drawImage(layer.canvas, 0, 0, oldW, oldH, 0, 0, newW, newH);
            layer.canvas = next;
            layer.ctx = nctx;
            if (layer.type === 'text' && layer.text) {
                layer.text.x = layer.text.x * (newW / oldW);
                layer.text.y = layer.text.y * (newH / oldH);
                layer.text.fontSize = Math.max(1, Math.round(layer.text.fontSize * (newH / oldH)));
                layer.text.bounds = measureTextBounds(layer.text);
            }
            touchLayer(layer);
        }
        doc.width = newW;
        doc.height = newH;
        editor.setSelectionBoth(null);
        editor.setCropBoth(null);
        editor.setModal(null);
        editor.pushHistory('Image size');
        editor.fitView();
        editor.requestRender();
        editor.bump();
        editor.requestOverlay();
    }

    function applyPixelFilter(kind: PixelFilterKind): void {
        const layer = editor.requirePaintableLayer();
        if (!layer) {
            return;
        }
        const doc = editor.doc;
        const bounds = editor.selection
            ? clampRectToDoc(editor.selection, doc.width, doc.height)
            : { x: 0, y: 0, w: doc.width, h: doc.height };
        if (bounds.w <= 0 || bounds.h <= 0) {
            return;
        }
        const image = layer.ctx.getImageData(bounds.x, bounds.y, bounds.w, bounds.h);
        const fn = kind === 'invert' ? invertPixels : kind === 'grayscale' ? grayscalePixels : kind === 'sepia' ? sepiaPixels : null;
        if (!fn) {
            return;
        }
        fn(image.data);
        layer.ctx.putImageData(image, bounds.x, bounds.y);
        if (layer.type === 'text') {
            layer.type = 'raster';
            layer.text = null;
        }
        touchLayer(layer);
        const labels: Record<PixelFilterKind, string> = { invert: 'Invert', grayscale: 'Grayscale', sepia: 'Sepia' };
        editor.pushHistory(labels[kind] || 'Filter');
        editor.requestRender();
        editor.bump();
    }

    function openAdjustments(): void {
        const layer = editor.requirePaintableLayer();
        if (!layer) {
            return;
        }
        const doc = editor.doc;
        const origFull = layer.ctx.getImageData(0, 0, doc.width, doc.height);
        const initial: AdjustValues = { brightness: 0, contrast: 0, saturation: 0, hue: 0, blur: 0 };
        editor.adjustSession = {
            layer,
            wasText: layer.type === 'text',
            origFull,
            values: initial,
            selection: editor.selection ? { ...editor.selection } : null,
            finalData: null
        };
        editor.setAdjustValues(initial);
        editor.setModal({ type: 'adjust' });
    }

    function handleAdjustChange(key: AdjustKey, value: number): void {
        const data = editor.adjustSession;
        if (!data) {
            return;
        }
        const values: AdjustValues = { ...data.values };
        values[key] = value;
        data.values = values;
        editor.setAdjustValues(values);
        const doc = editor.doc;
        const result = buildAdjustedImage(data.origFull, values, doc.width, doc.height, data.selection);
        data.finalData = result;
        data.layer.ctx.putImageData(result, 0, 0);
        editor.requestRender();
    }

    function cancelAdjustments(): void {
        const data = editor.adjustSession;
        if (data) {
            data.layer.ctx.putImageData(data.origFull, 0, 0);
        }
        editor.adjustSession = null;
        editor.setModal(null);
        editor.requestRender();
        editor.bump();
    }

    function commitAdjustments(): void {
        const data = editor.adjustSession;
        if (!data) {
            editor.setModal(null);
            return;
        }
        const layer = data.layer;
        const changed = ADJUST_KEYS.some((key) => data.values[key] !== 0);
        layer.ctx.putImageData(data.origFull, 0, 0);
        if (changed && data.finalData) {
            layer.ctx.putImageData(data.finalData, 0, 0);
            if (layer.type === 'text') {
                layer.type = 'raster';
                layer.text = null;
            }
            touchLayer(layer);
            editor.pushHistory('Adjustments');
        }
        editor.adjustSession = null;
        editor.setModal(null);
        editor.requestRender();
        editor.bump();
    }

    return {
        applyCropRect,
        confirmCrop,
        cancelCrop,
        applyResize,
        applyPixelFilter,
        openAdjustments,
        handleAdjustChange,
        cancelAdjustments,
        commitAdjustments
    };
}
