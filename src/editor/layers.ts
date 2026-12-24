import type { Editor } from './Editor';
import type { TransformKind } from '../types';
import { clamp } from '../lib/pure';
import { createCanvas, createLayerObject, contentBounds, touchLayer } from '../lib/canvas';

export function createLayerActions(editor: Editor) {
    function selectLayer(id: string): void {
        const doc = editor.doc;
        if (doc.activeLayerId === id) {
            return;
        }
        editor.textSession = null;
        doc.activeLayerId = id;
        editor.bump();
        editor.requestOverlay();
    }

    function addLayer(): void {
        const doc = editor.doc;
        doc.layerCounter = (doc.layerCounter || 0) + 1;
        const layer = createLayerObject({ name: 'Layer ' + doc.layerCounter, width: doc.width, height: doc.height });
        editor.insertLayerAboveActive(layer, doc);
        doc.activeLayerId = layer.id;
        editor.pushHistory('New layer');
        editor.bump();
    }

    function duplicateLayer(): void {
        const doc = editor.doc;
        const active = editor.getActiveLayer();
        if (!active) {
            editor.toast('Select a layer first.');
            return;
        }
        const copy = createLayerObject({
            name: active.name + ' copy',
            width: doc.width,
            height: doc.height,
            type: active.type,
            visible: active.visible,
            opacity: active.opacity,
            blendMode: active.blendMode
        });
        copy.ctx.drawImage(active.canvas, 0, 0);
        copy.rev = 1;
        if (active.type === 'text' && active.text) {
            copy.text = { ...active.text };
            if (active.text.bounds) {
                copy.text.bounds = { ...active.text.bounds };
            }
        }
        const idx = doc.layers.indexOf(active);
        doc.layers.splice(idx + 1, 0, copy);
        doc.activeLayerId = copy.id;
        editor.pushHistory('Duplicate layer');
        editor.bump();
    }

    function deleteLayer(): void {
        const doc = editor.doc;
        if (doc.layers.length <= 1) {
            editor.toast('You cannot delete the only layer.');
            return;
        }
        const idx = editor.activeLayerIndex();
        if (idx === -1) {
            return;
        }
        doc.layers.splice(idx, 1);
        const nextIdx = Math.max(0, idx - 1);
        doc.activeLayerId = doc.layers[nextIdx].id;
        editor.textSession = null;
        editor.pushHistory('Delete layer');
        editor.requestRender();
        editor.bump();
    }

    function moveLayer(direction: number): void {
        const doc = editor.doc;
        const idx = editor.activeLayerIndex();
        const target = idx + direction;
        if (idx === -1 || target < 0 || target >= doc.layers.length) {
            return;
        }
        const tmp = doc.layers[target];
        doc.layers[target] = doc.layers[idx];
        doc.layers[idx] = tmp;
        editor.pushHistory(direction > 0 ? 'Bring layer forward' : 'Send layer backward');
        editor.requestRender();
        editor.bump();
    }

    function renameLayer(id: string, name: string): void {
        const doc = editor.doc;
        let layer = null;
        for (const candidate of doc.layers) {
            if (candidate.id === id) {
                layer = candidate;
                break;
            }
        }
        if (!layer) {
            return;
        }
        const trimmed = String(name || '').trim().slice(0, 80);
        if (!trimmed || trimmed === layer.name) {
            return;
        }
        layer.name = trimmed;
        editor.pushHistory('Rename layer');
        editor.bump();
    }

    function commitRename(): void {
        if (editor.renameCancel) {
            editor.renameCancel = false;
            editor.setRenaming(null);
            return;
        }
        const current = editor.renaming;
        if (!current) {
            return;
        }
        editor.setRenaming(null);
        renameLayer(current.id, current.value);
    }

    function toggleVisibility(id: string): void {
        const doc = editor.doc;
        for (const layer of doc.layers) {
            if (layer.id === id) {
                layer.visible = !layer.visible;
                editor.pushHistory(layer.visible ? 'Show layer' : 'Hide layer');
                editor.requestRender();
                editor.bump();
                return;
            }
        }
    }

    function handleBlendChange(value: string): void {
        const layer = editor.getActiveLayer();
        if (!layer || layer.blendMode === value) {
            return;
        }
        layer.blendMode = value;
        editor.pushHistory('Blend mode');
        editor.requestRender();
        editor.bump();
    }

    function handleOpacityPointerDown(): void {
        editor.opacityGesture = { lastPushAt: 0 };
    }

    function handleOpacityChange(e: { target: { value: string | number } }): void {
        const layer = editor.getActiveLayer();
        if (!layer) {
            return;
        }
        const percent = clamp(Number(e.target.value), 0, 100);
        if (Math.abs(layer.opacity - percent / 100) < 0.001) {
            return;
        }
        layer.opacity = percent / 100;
        const now = performance.now();
        const g = editor.opacityGesture;
        if (g && g.lastPushAt && now - g.lastPushAt < 800) {
            editor.replaceTopHistory('Layer opacity');
        } else {
            editor.pushHistory('Layer opacity');
        }
        if (g) {
            g.lastPushAt = now;
        }
        editor.requestRender();
        editor.bump();
    }

    function handleOpacityPointerUp(): void {
        editor.opacityGesture = null;
    }

    function requirePaintableLayer() {
        const layer = editor.getActiveLayer();
        if (!layer) {
            editor.toast('Select a layer first.');
            return null;
        }
        if (!layer.visible) {
            editor.toast('The active layer is hidden. Toggle its visibility to edit it.');
            return null;
        }
        return layer;
    }

    function mergeDown(): void {
        const doc = editor.doc;
        const idx = editor.activeLayerIndex();
        if (idx <= 0) {
            editor.toast('There is no layer below to merge into.');
            return;
        }
        const upper = doc.layers[idx];
        const lower = doc.layers[idx - 1];
        const merged = createLayerObject({ name: lower.name, width: doc.width, height: doc.height });
        merged.ctx.drawImage(lower.canvas, 0, 0);
        if (upper.visible && upper.opacity > 0) {
            merged.ctx.save();
            merged.ctx.globalAlpha = upper.opacity;
            merged.ctx.globalCompositeOperation = (upper.blendMode || 'source-over') as GlobalCompositeOperation;
            merged.ctx.drawImage(upper.canvas, 0, 0);
            merged.ctx.restore();
        }
        merged.rev = 1;
        doc.layers.splice(idx - 1, 2, merged);
        doc.activeLayerId = merged.id;
        editor.textSession = null;
        editor.pushHistory('Merge down');
        editor.requestRender();
        editor.bump();
    }

    function flattenImage(): void {
        const doc = editor.doc;
        const merged = createLayerObject({ name: 'Background', width: doc.width, height: doc.height });
        for (const layer of doc.layers) {
            if (!layer.visible || layer.opacity <= 0) {
                continue;
            }
            merged.ctx.save();
            merged.ctx.globalAlpha = layer.opacity;
            merged.ctx.globalCompositeOperation = (layer.blendMode || 'source-over') as GlobalCompositeOperation;
            merged.ctx.drawImage(layer.canvas, 0, 0);
            merged.ctx.restore();
        }
        merged.rev = 1;
        doc.layers = [merged];
        doc.activeLayerId = merged.id;
        editor.textSession = null;
        editor.pushHistory('Flatten image');
        editor.requestRender();
        editor.bump();
    }

    function transformLayer(kind: TransformKind): void {
        const doc = editor.doc;
        const layer = editor.getActiveLayer();
        if (!layer) {
            editor.toast('Select a layer to transform.');
            return;
        }
        const bounds = contentBounds(layer);
        if (!bounds) {
            editor.toast('The active layer is empty.');
            return;
        }
        const temp = createCanvas(doc.width, doc.height);
        const tctx = temp.getContext('2d')!;
        const cx = bounds.x + bounds.w / 2;
        const cy = bounds.y + bounds.h / 2;
        tctx.save();
        if (kind === 'flip-h') {
            tctx.translate(cx, 0);
            tctx.scale(-1, 1);
            tctx.translate(-cx, 0);
        } else if (kind === 'flip-v') {
            tctx.translate(0, cy);
            tctx.scale(1, -1);
            tctx.translate(0, -cy);
        } else if (kind === 'rotate-cw') {
            tctx.translate(cx, cy);
            tctx.rotate(Math.PI / 2);
            tctx.translate(-cx, -cy);
        } else if (kind === 'rotate-ccw') {
            tctx.translate(cx, cy);
            tctx.rotate(-Math.PI / 2);
            tctx.translate(-cx, -cy);
        } else if (kind === 'rotate-180') {
            tctx.translate(cx, cy);
            tctx.rotate(Math.PI);
            tctx.translate(-cx, -cy);
        }
        tctx.drawImage(layer.canvas, 0, 0);
        tctx.restore();
        layer.ctx.clearRect(0, 0, doc.width, doc.height);
        layer.ctx.drawImage(temp, 0, 0);
        if (layer.type === 'text') {
            layer.type = 'raster';
            layer.text = null;
        }
        touchLayer(layer);
        const labels: Record<TransformKind, string> = {
            'flip-h': 'Flip horizontal',
            'flip-v': 'Flip vertical',
            'rotate-cw': 'Rotate 90° clockwise',
            'rotate-ccw': 'Rotate 90° counter-clockwise',
            'rotate-180': 'Rotate 180°'
        };
        editor.pushHistory(labels[kind] || 'Transform layer');
        editor.requestRender();
        editor.bump();
    }

    return {
        selectLayer,
        addLayer,
        duplicateLayer,
        deleteLayer,
        moveLayer,
        renameLayer,
        commitRename,
        toggleVisibility,
        handleBlendChange,
        handleOpacityPointerDown,
        handleOpacityChange,
        handleOpacityPointerUp,
        requirePaintableLayer,
        mergeDown,
        flattenImage,
        transformLayer
    };
}
