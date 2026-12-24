import type * as React from 'react';
import type { Editor } from './Editor';
import type { Layer, Point, TextSettings } from '../types';
import { clamp, clampRectToDoc } from '../lib/pure';
import { createLayerObject, measureTextBounds, rasterizeTextLayer, touchLayer } from '../lib/canvas';

export function createTextEditActions(editor: Editor) {
    function findTextLayerAt(pt: Point): Layer | null {
        const doc = editor.doc;
        for (let i = doc.layers.length - 1; i >= 0; i--) {
            const layer = doc.layers[i];
            if (layer.type === 'text' && layer.visible && layer.text) {
                const b = layer.text.bounds || measureTextBounds(layer.text);
                if (pt.x >= b.x && pt.y >= b.y && pt.x <= b.x + b.w && pt.y <= b.y + b.h) {
                    return layer;
                }
            }
        }
        return null;
    }

    function createTextLayerAt(pt: Point): void {
        const doc = editor.doc;
        const s = editor.settings;
        const layer = createLayerObject({ name: 'Text', width: doc.width, height: doc.height, type: 'text' });
        layer.text = {
            content: 'Text',
            x: Math.round(pt.x),
            y: Math.round(pt.y),
            fontSize: clamp(Math.round(s.fontSize), 1, 1000),
            fontFamily: s.fontFamily,
            bold: !!s.bold,
            italic: !!s.italic,
            color: s.primary
        };
        rasterizeTextLayer(layer);
        layer.rev = 1;
        editor.insertLayerAboveActive(layer, doc);
        doc.activeLayerId = layer.id;
        editor.pushHistory('Add text layer');
        editor.requestRender();
        editor.bump();
        editor.incrementTextFocus();
    }

    function handleTextFocus(): void {
        const layer = editor.getActiveLayer();
        if (layer && layer.type === 'text') {
            editor.textSession = { active: true, layerId: layer.id, pushed: false };
        }
    }

    function handleTextBlur(): void {
        editor.textSession = null;
    }

    function handleTextContentChange(e: React.ChangeEvent<HTMLTextAreaElement>): void {
        const layer = editor.getActiveLayer();
        if (!layer || layer.type !== 'text' || !layer.text) {
            return;
        }
        layer.text.content = e.target.value;
        rasterizeTextLayer(layer);
        touchLayer(layer);
        const session = editor.textSession;
        if (session && session.layerId === layer.id && session.pushed) {
            editor.replaceTopHistory('Edit text');
        } else {
            editor.pushHistory('Edit text');
            editor.textSession = { active: true, layerId: layer.id, pushed: true };
        }
        editor.requestRender();
        editor.bump();
    }

    function changeTextStyle(patch: Partial<TextSettings> & { color?: string }): void {
        const layer = editor.getActiveLayer();
        if (layer && layer.type === 'text' && layer.text) {
            let changed = false;
            const textRecord = layer.text as unknown as Record<string, unknown>;
            for (const key of Object.keys(patch)) {
                const value = (patch as Record<string, unknown>)[key];
                if (textRecord[key] !== value) {
                    textRecord[key] = value;
                    changed = true;
                }
            }
            if (!changed) {
                return;
            }
            rasterizeTextLayer(layer);
            touchLayer(layer);
            editor.pushHistory('Text style');
            editor.requestRender();
            editor.bump();
        } else {
            const mapped: Record<string, unknown> = {};
            for (const key of Object.keys(patch)) {
                const value = (patch as Record<string, unknown>)[key];
                if (key === 'color') {
                    mapped.primary = value;
                } else {
                    mapped[key] = value;
                }
            }
            editor.applySettings({ ...editor.settings, ...(mapped as Partial<typeof editor.settings>) });
            editor.requestOverlay();
        }
    }

    function clearPixels(): void {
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
        layer.ctx.clearRect(bounds.x, bounds.y, bounds.w, bounds.h);
        if (layer.type === 'text') {
            layer.type = 'raster';
            layer.text = null;
        }
        touchLayer(layer);
        editor.pushHistory('Clear');
        editor.requestRender();
        editor.bump();
    }

    function fillWithPrimary(): void {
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
        layer.ctx.save();
        layer.ctx.globalAlpha = 1;
        layer.ctx.globalCompositeOperation = 'source-over';
        layer.ctx.fillStyle = editor.settings.primary;
        layer.ctx.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
        layer.ctx.restore();
        if (layer.type === 'text') {
            layer.type = 'raster';
            layer.text = null;
        }
        touchLayer(layer);
        editor.pushHistory('Fill with primary color');
        editor.requestRender();
        editor.bump();
    }

    function nudge(key: string, amount: number): void {
        const layer = editor.getActiveLayer();
        if (!layer) {
            return;
        }
        let dx = 0;
        let dy = 0;
        if (key === 'ArrowLeft') {
            dx = -amount;
        } else if (key === 'ArrowRight') {
            dx = amount;
        } else if (key === 'ArrowUp') {
            dy = -amount;
        } else if (key === 'ArrowDown') {
            dy = amount;
        } else {
            return;
        }
        const doc = editor.doc;
        const img = layer.ctx.getImageData(0, 0, doc.width, doc.height);
        layer.ctx.clearRect(0, 0, doc.width, doc.height);
        layer.ctx.putImageData(img, dx, dy);
        if (layer.type === 'text' && layer.text) {
            layer.text.x += dx;
            layer.text.y += dy;
            if (layer.text.bounds) {
                layer.text.bounds.x += dx;
                layer.text.bounds.y += dy;
            }
        }
        touchLayer(layer);
        editor.pushHistory('Nudge layer');
        editor.requestRender();
        editor.bump();
    }

    return {
        findTextLayerAt,
        createTextLayerAt,
        handleTextFocus,
        handleTextBlur,
        handleTextContentChange,
        changeTextStyle,
        clearPixels,
        fillWithPrimary,
        nudge
    };
}
