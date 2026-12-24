import type { Editor } from './Editor';
import { clamp } from '../lib/pure';

export function createRenderActions(editor: Editor) {
    function renderCompositeNow(): void {
        const doc = editor.doc;
        const cv = editor.compositeCanvasRef.current;
        if (!cv || !doc) {
            return;
        }
        if (cv.width !== doc.width) {
            cv.width = doc.width;
        }
        if (cv.height !== doc.height) {
            cv.height = doc.height;
        }
        const ctx = cv.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
            return;
        }
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, cv.width, cv.height);
        for (const layer of doc.layers) {
            if (!layer.visible) {
                continue;
            }
            const alpha = clamp(layer.opacity, 0, 1);
            if (alpha <= 0) {
                continue;
            }
            ctx.globalAlpha = alpha;
            ctx.globalCompositeOperation = layer.blendMode as GlobalCompositeOperation || 'source-over';
            ctx.drawImage(layer.canvas, 0, 0);
        }
        ctx.restore();
    }

    function drawOverlayNow(): void {
        const ov = editor.overlayCanvasRef.current;
        const doc = editor.doc;
        if (!ov || !doc) {
            return;
        }
        if (ov.width !== doc.width) {
            ov.width = doc.width;
        }
        if (ov.height !== doc.height) {
            ov.height = doc.height;
        }
        const ctx = ov.getContext('2d');
        if (!ctx) {
            return;
        }
        ctx.clearRect(0, 0, doc.width, doc.height);
        const zoom = editor.view.zoom;
        const px = 1 / zoom;
        const s = editor.settings;
        const g = editor.gesture;

        const crop = editor.cropRect;
        if (crop && crop.w > 0 && crop.h > 0) {
            ctx.save();
            ctx.fillStyle = 'rgba(0,0,0,0.58)';
            ctx.fillRect(0, 0, doc.width, crop.y);
            ctx.fillRect(0, crop.y + crop.h, doc.width, Math.max(0, doc.height - crop.y - crop.h));
            ctx.fillRect(0, crop.y, crop.x, crop.h);
            ctx.fillRect(crop.x + crop.w, crop.y, Math.max(0, doc.width - crop.x - crop.w), crop.h);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = Math.max(1, px);
            ctx.setLineDash([]);
            ctx.strokeRect(crop.x + px / 2, crop.y + px / 2, Math.max(0, crop.w - px), Math.max(0, crop.h - px));
            ctx.fillStyle = 'rgba(255,255,255,0.3)';
            const thick = Math.max(1, Math.round(px));
            for (let i = 1; i < 3; i++) {
                ctx.fillRect(crop.x + crop.w * i / 3, crop.y, thick, crop.h);
                ctx.fillRect(crop.x, crop.y + crop.h * i / 3, crop.w, thick);
            }
            ctx.restore();
        }

        const sel = editor.previewRect || editor.selection;
        if (sel && sel.w > 0 && sel.h > 0) {
            ctx.save();
            ctx.lineWidth = Math.max(1, px);
            ctx.strokeStyle = 'rgba(0,0,0,0.9)';
            ctx.setLineDash([]);
            ctx.strokeRect(sel.x + px / 2, sel.y + px / 2, Math.max(0, sel.w - px), Math.max(0, sel.h - px));
            ctx.strokeStyle = '#ffffff';
            ctx.setLineDash([4 * px, 4 * px]);
            ctx.lineDashOffset = -editor.ants * px;
            ctx.strokeRect(sel.x + px / 2, sel.y + px / 2, Math.max(0, sel.w - px), Math.max(0, sel.h - px));
            ctx.restore();
        }

        const pointer = editor.pointer;
        if (pointer.inside && !editor.space && !(g && g.type === 'pan')) {
            if (s.tool === 'brush' || s.tool === 'eraser') {
                const size = s.tool === 'eraser' ? s.eraserSize : s.brushSize;
                const radius = Math.max(0.5, size / 2);
                ctx.save();
                ctx.lineWidth = 1.4 * px;
                ctx.strokeStyle = 'rgba(0,0,0,0.7)';
                ctx.beginPath();
                ctx.arc(pointer.x, pointer.y, radius, 0, Math.PI * 2);
                ctx.stroke();
                ctx.lineWidth = 0.8 * px;
                ctx.strokeStyle = 'rgba(255,255,255,0.95)';
                ctx.beginPath();
                ctx.arc(pointer.x, pointer.y, radius, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
        }
    }

    function requestRender(): void {
        if (editor.raf) {
            return;
        }
        editor.raf = requestAnimationFrame(() => {
            editor.raf = 0;
            renderCompositeNow();
            drawOverlayNow();
        });
    }

    function requestOverlay(): void {
        if (editor.overlayRaf) {
            return;
        }
        editor.overlayRaf = requestAnimationFrame(() => {
            editor.overlayRaf = 0;
            drawOverlayNow();
        });
    }

    return {
        renderCompositeNow,
        drawOverlayNow,
        requestRender,
        requestOverlay
    };
}
