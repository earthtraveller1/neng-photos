import type { Editor } from './Editor';
import type { HistoryLayer, HistorySnapshot } from '../types';
import { MAX_HISTORY } from '../lib/constants';
import { clampRectToDoc } from '../lib/pure';
import { createLayerObject } from '../lib/canvas';

export function createHistoryActions(editor: Editor) {
    function snapshotDoc(prev: HistorySnapshot | null): HistorySnapshot {
        const doc = editor.doc;
        const prevById: Record<string, HistoryLayer> = {};
        if (prev) {
            for (const layer of prev.layers) {
                prevById[layer.id] = layer;
            }
        }
        const layers: HistoryLayer[] = doc.layers.map((layer) => {
            const prevLayer = prevById[layer.id];
            let pixels: ImageData;
            if (prevLayer && prevLayer.rev === layer.rev &&
                prevLayer.pixels.width === layer.canvas.width &&
                prevLayer.pixels.height === layer.canvas.height) {
                pixels = prevLayer.pixels;
            } else {
                pixels = layer.ctx.getImageData(0, 0, layer.canvas.width, layer.canvas.height);
            }
            return {
                id: layer.id,
                name: layer.name,
                visible: layer.visible,
                opacity: layer.opacity,
                blendMode: layer.blendMode,
                type: layer.type,
                text: layer.text
                    ? { ...layer.text, ...(layer.text.bounds ? { bounds: { ...layer.text.bounds } } : {}) }
                    : null,
                rev: layer.rev,
                pixels
            };
        });
        return {
            width: doc.width,
            height: doc.height,
            activeLayerId: doc.activeLayerId,
            layers
        };
    }

    function pushHistory(label?: string): void {
        const h = editor.history;
        const prev = h.entries[h.index] || null;
        const snap = snapshotDoc(prev);
        snap.label = label || 'Edit';
        h.entries = h.entries.slice(0, h.index + 1);
        h.entries.push(snap);
        if (h.entries.length > MAX_HISTORY) {
            h.entries.shift();
        }
        h.index = h.entries.length - 1;
    }

    function replaceTopHistory(label?: string): void {
        const h = editor.history;
        if (h.index < 0) {
            pushHistory(label);
            return;
        }
        const prev = h.entries[h.index - 1] || null;
        const snap = snapshotDoc(prev);
        snap.label = label || 'Edit';
        h.entries[h.index] = snap;
    }

    function resetHistory(label?: string): void {
        editor.history = { entries: [], index: -1 };
        pushHistory(label || 'New document');
    }

    function restoreSnapshot(snap: HistorySnapshot): void {
        const doc = editor.doc;
        doc.width = snap.width;
        doc.height = snap.height;
        doc.activeLayerId = snap.activeLayerId;
        doc.layers = snap.layers.map((s) => {
            const layer = createLayerObject({
                id: s.id,
                name: s.name,
                width: snap.width,
                height: snap.height,
                type: s.type,
                visible: s.visible,
                opacity: s.opacity,
                blendMode: s.blendMode
            });
            const pixels = new Uint8ClampedArray(s.pixels.data);
            layer.ctx.putImageData(new ImageData(pixels, s.pixels.width, s.pixels.height), 0, 0);
            layer.rev = s.rev;
            if (s.text) {
                layer.text = { ...s.text };
                if (s.text.bounds) {
                    layer.text.bounds = { ...s.text.bounds };
                }
            }
            return layer;
        });
        let activeExists = false;
        for (const layer of doc.layers) {
            if (layer.id === doc.activeLayerId) {
                activeExists = true;
                break;
            }
        }
        if (!activeExists) {
            doc.activeLayerId = doc.layers.length ? doc.layers[doc.layers.length - 1].id : null;
        }
        editor.gesture = null;
        editor.previewRect = null;
        editor.opacityGesture = null;
        editor.textSession = null;
        editor.setCropBoth(null);
        const sel = editor.selection;
        if (sel) {
            const clamped = clampRectToDoc(sel, doc.width, doc.height);
            if (clamped.w < 1 || clamped.h < 1) {
                editor.setSelectionBoth(null);
            } else if (clamped.x !== sel.x || clamped.y !== sel.y || clamped.w !== sel.w || clamped.h !== sel.h) {
                editor.setSelectionBoth(clamped);
            }
        }
        editor.refreshCursor();
        editor.requestRender();
        editor.bump();
    }

    function undo(): void {
        const h = editor.history;
        if (h.index <= 0) {
            editor.toast('Nothing to undo.');
            return;
        }
        h.index -= 1;
        restoreSnapshot(h.entries[h.index]);
    }

    function redo(): void {
        const h = editor.history;
        if (h.index >= h.entries.length - 1) {
            editor.toast('Nothing to redo.');
            return;
        }
        h.index += 1;
        restoreSnapshot(h.entries[h.index]);
    }

    return {
        snapshotDoc,
        pushHistory,
        replaceTopHistory,
        resetHistory,
        restoreSnapshot,
        undo,
        redo
    };
}
