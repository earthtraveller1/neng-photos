import type * as React from 'react';
import type { Editor } from './Editor';
import type { Layer, Point, Rect, StrokeParams } from '../types';
import { clamp, clampRectToDoc, floodFill, hexToRgb, normalizeRect, rgbToHex } from '../lib/pure';
import { drawDab, drawGradientFill, drawShape, strokeDabs, touchLayer } from '../lib/canvas';

export function createPaintingActions(editor: Editor) {
    function startStroke(layer: Layer, pt: Point): void {
        const s = editor.settings;
        const isEraser = s.tool === 'eraser';
        const rgb = hexToRgb(s.primary);
        const params: StrokeParams = {
            size: Math.max(1, isEraser ? s.eraserSize : s.brushSize),
            hardness: isEraser ? 1 : clamp(s.brushHardness / 100, 0, 1),
            opacity: clamp((isEraser ? s.eraserOpacity : s.brushOpacity) / 100, 0, 1),
            erase: isEraser,
            hex: s.primary,
            rgb: rgb.r + ',' + rgb.g + ',' + rgb.b,
            clip: editor.selection ? { ...editor.selection } : null
        };
        if (layer.type === 'text') {
            layer.type = 'raster';
            layer.text = null;
        }
        drawDab(layer.ctx, pt.x, pt.y, params);
        editor.gesture = { type: 'stroke', layer, params, last: pt, changed: true };
        editor.requestRender();
    }

    function startMove(layer: Layer, pt: Point): void {
        const doc = editor.doc;
        editor.gesture = {
            type: 'move',
            layer,
            start: pt,
            orig: layer.ctx.getImageData(0, 0, doc.width, doc.height),
            dx: 0,
            dy: 0,
            changed: false
        };
    }

    function startPan(e: React.PointerEvent<HTMLCanvasElement>): void {
        editor.gesture = {
            type: 'pan',
            startClientX: e.clientX,
            startClientY: e.clientY,
            startPanX: editor.view.panX,
            startPanY: editor.view.panY
        };
        try {
            if (editor.overlayCanvasRef.current) {
                editor.overlayCanvasRef.current.setPointerCapture(e.pointerId);
            }
        } catch (err) {
            // Pointer capture is best-effort.
        }
        editor.refreshCursor();
    }

    function sampleColorAt(pt: Point): void {
        if (!editor.insideDoc(pt)) {
            return;
        }
        editor.renderCompositeNow();
        const cv = editor.compositeCanvasRef.current;
        if (!cv) {
            return;
        }
        const ctx = cv.getContext('2d');
        if (!ctx) {
            return;
        }
        const data = ctx.getImageData(Math.floor(pt.x), Math.floor(pt.y), 1, 1).data;
        const hex = data[3] === 0 ? '#ffffff' : rgbToHex(data[0], data[1], data[2]);
        if (hex !== editor.settings.primary) {
            editor.updateSetting('primary', hex);
        }
    }

    function applyBucket(pt: Point): void {
        if (!editor.insideDoc(pt)) {
            return;
        }
        const layer = editor.requirePaintableLayer();
        if (!layer) {
            return;
        }
        const doc = editor.doc;
        const x = Math.floor(pt.x);
        const y = Math.floor(pt.y);
        let sel: Rect | null = null;
        if (editor.selection) {
            sel = clampRectToDoc(editor.selection, doc.width, doc.height);
            if (sel.w <= 0 || sel.h <= 0) {
                return;
            }
            if (x < sel.x || y < sel.y || x >= sel.x + sel.w || y >= sel.y + sel.h) {
                editor.toast('Click inside the selection to fill it.');
                return;
            }
        }
        const image = layer.ctx.getImageData(0, 0, doc.width, doc.height);
        const c = hexToRgb(editor.settings.primary);
        const count = floodFill(image.data, doc.width, doc.height, x, y, { r: c.r, g: c.g, b: c.b, a: 255 }, editor.settings.bucketTolerance, sel);
        if (count === 0) {
            return;
        }
        layer.ctx.putImageData(image, 0, 0);
        if (layer.type === 'text') {
            layer.type = 'raster';
            layer.text = null;
        }
        touchLayer(layer);
        editor.pushHistory('Paint bucket');
        editor.requestRender();
        editor.bump();
    }

    function updateGestureFromEvent(e: React.PointerEvent<HTMLCanvasElement>): void {
        const g = editor.gesture;
        if (!g) {
            return;
        }
        if (g.type === 'pan') {
            editor.setViewBoth({
                zoom: editor.view.zoom,
                panX: (g.startPanX || 0) + (e.clientX - (g.startClientX || 0)),
                panY: (g.startPanY || 0) + (e.clientY - (g.startClientY || 0))
            });
            return;
        }
        const pt = editor.getDocPoint(e);
        if (g.type === 'stroke') {
            strokeDabs(g.layer!.ctx, g.last!, pt, g.params!);
            g.last = pt;
            g.changed = true;
            editor.requestRender();
        } else if (g.type === 'move') {
            const doc = editor.doc;
            const dx = Math.round(pt.x - g.start!.x);
            const dy = Math.round(pt.y - g.start!.y);
            if (dx === g.dx && dy === g.dy) {
                return;
            }
            g.dx = dx;
            g.dy = dy;
            if (dx !== 0 || dy !== 0) {
                g.changed = true;
            }
            g.layer!.ctx.clearRect(0, 0, doc.width, doc.height);
            g.layer!.ctx.putImageData(g.orig!, dx, dy);
            editor.requestRender();
        } else if (g.type === 'marquee') {
            const cur = editor.clampPoint(pt);
            const rect = normalizeRect(g.start!, cur);
            g.currentRect = rect;
            editor.previewRect = rect;
            editor.requestOverlay();
        } else if (g.type === 'crop') {
            const curCrop = editor.clampPoint(pt);
            const cropRegion = normalizeRect(g.start!, curCrop);
            g.currentRect = cropRegion;
            editor.cropRect = cropRegion;
            editor.requestOverlay();
        } else if (g.type === 'shape') {
            const s = editor.settings;
            g.layer!.ctx.putImageData(g.orig!, 0, 0);
            const dist = Math.sqrt(Math.pow(pt.x - g.start!.x, 2) + Math.pow(pt.y - g.start!.y, 2));
            if (dist >= 0.01) {
                g.changed = true;
                drawShape(g.layer!.ctx, g.shape!, g.start!, pt, {
                    fill: s.shapeFill,
                    stroke: s.shapeStroke,
                    strokeWidth: Math.max(1, s.shapeStrokeWidth),
                    lineWidth: Math.max(1, s.lineWidth),
                    fillColor: s.primary,
                    strokeColor: g.shape === 'line' ? s.primary : s.secondary,
                    clip: g.clip || null,
                    constrain: !!e.shiftKey
                });
            }
            editor.requestRender();
        } else if (g.type === 'gradient') {
            const docGrad = editor.doc;
            const sg = editor.settings;
            g.layer!.ctx.putImageData(g.orig!, 0, 0);
            const ok = drawGradientFill(g.layer!.ctx, g.start!, pt, {
                type: sg.gradientType,
                color1: sg.primary,
                color2: sg.secondary,
                toSecondary: sg.gradientToSecondary,
                width: docGrad.width,
                height: docGrad.height,
                clip: g.clip || null
            });
            g.changed = !!ok;
            editor.requestRender();
        } else if (g.type === 'eyedropper') {
            sampleColorAt(pt);
        }
    }

    function onOverlayPointerDown(e: React.PointerEvent<HTMLCanvasElement>): void {
        if (e.button === 1 || editor.space || editor.settings.tool === 'hand') {
            e.preventDefault();
            startPan(e);
            return;
        }
        if (e.button !== 0 || editor.gesture) {
            return;
        }
        const doc = editor.doc;
        const pt = editor.getDocPoint(e);
        const s = editor.settings;
        const tool = s.tool;
        editor.pointer = { x: pt.x, y: pt.y, inside: editor.isOverCanvas(e) };
        try {
            e.currentTarget.setPointerCapture(e.pointerId);
        } catch (err) {
            // Pointer capture is best-effort.
        }

        if (tool === 'brush' || tool === 'eraser') {
            const paintLayer = editor.requirePaintableLayer();
            if (!paintLayer) {
                return;
            }
            startStroke(paintLayer, pt);
        } else if (tool === 'move') {
            const moveLayerObj = editor.getActiveLayer();
            if (!moveLayerObj) {
                editor.toast('Select a layer to move.');
                return;
            }
            startMove(moveLayerObj, pt);
        } else if (tool === 'marquee') {
            const start = editor.clampPoint(pt);
            editor.setSelectionBoth(null);
            editor.previewRect = { x: start.x, y: start.y, w: 0, h: 0 };
            editor.gesture = { type: 'marquee', start, currentRect: null };
            editor.requestOverlay();
        } else if (tool === 'bucket') {
            applyBucket(pt);
        } else if (tool === 'eyedropper') {
            sampleColorAt(pt);
            editor.gesture = { type: 'eyedropper' };
        } else if (tool === 'gradient') {
            const gradLayer = editor.requirePaintableLayer();
            if (!gradLayer) {
                return;
            }
            editor.gesture = {
                type: 'gradient',
                layer: gradLayer,
                start: pt,
                orig: gradLayer.ctx.getImageData(0, 0, doc.width, doc.height),
                changed: false,
                clip: editor.selection ? { ...editor.selection } : null
            };
        } else if (tool === 'rect' || tool === 'ellipse' || tool === 'line') {
            const shapeLayer = editor.requirePaintableLayer();
            if (!shapeLayer) {
                return;
            }
            editor.gesture = {
                type: 'shape',
                shape: tool,
                layer: shapeLayer,
                start: pt,
                orig: shapeLayer.ctx.getImageData(0, 0, doc.width, doc.height),
                changed: false,
                clip: editor.selection ? { ...editor.selection } : null
            };
        } else if (tool === 'text') {
            const hit = editor.findTextLayerAt(pt);
            if (hit) {
                doc.activeLayerId = hit.id;
                editor.bump();
                editor.incrementTextFocus();
            } else {
                editor.createTextLayerAt(pt);
            }
        } else if (tool === 'crop') {
            const cropStart = editor.clampPoint(pt);
            editor.setCropBoth(null);
            editor.gesture = { type: 'crop', start: cropStart, currentRect: null };
            editor.requestOverlay();
        } else if (tool === 'zoom') {
            editor.zoomAtClient(e.clientX, e.clientY, editor.view.zoom * (e.altKey ? 1 / 1.5 : 1.5));
        }
        editor.refreshCursor();
        editor.requestOverlay();
    }

    function onOverlayPointerMove(e: React.PointerEvent<HTMLCanvasElement>): void {
        const pt = editor.getDocPoint(e);
        const inside = editor.isOverCanvas(e);
        editor.pointer = { x: pt.x, y: pt.y, inside };
        if (editor.coordsRef.current) {
            editor.coordsRef.current.textContent = editor.insideDoc(pt) ? Math.floor(pt.x) + ', ' + Math.floor(pt.y) : '–, –';
        }
        updateGestureFromEvent(e);
        editor.requestOverlay();
    }

    function finishGesture(): void {
        const g = editor.gesture;
        if (!g) {
            return;
        }
        editor.gesture = null;
        if (g.type === 'pan') {
            editor.refreshCursor();
            return;
        }
        if (g.type === 'stroke') {
            touchLayer(g.layer!);
            editor.pushHistory(g.params!.erase ? 'Erase' : 'Brush stroke');
            editor.requestRender();
            editor.bump();
        } else if (g.type === 'move') {
            if (g.changed && (g.dx !== 0 || g.dy !== 0)) {
                if (g.layer!.type === 'text' && g.layer!.text) {
                    g.layer!.text.x += g.dx || 0;
                    g.layer!.text.y += g.dy || 0;
                    if (g.layer!.text.bounds) {
                        g.layer!.text.bounds.x += g.dx || 0;
                        g.layer!.text.bounds.y += g.dy || 0;
                    }
                }
                touchLayer(g.layer!);
                editor.pushHistory('Move layer');
                editor.bump();
            }
            editor.requestRender();
        } else if (g.type === 'shape' || g.type === 'gradient') {
            if (g.changed) {
                if (g.layer!.type === 'text') {
                    g.layer!.type = 'raster';
                    g.layer!.text = null;
                }
                touchLayer(g.layer!);
                editor.pushHistory(g.type === 'gradient' ? 'Gradient' : 'Shape');
                editor.bump();
            }
            editor.requestRender();
        } else if (g.type === 'marquee') {
            editor.previewRect = null;
            const rect = g.currentRect;
            editor.setSelectionBoth(rect && rect.w >= 1 && rect.h >= 1 ? rect : null);
            editor.bump();
            editor.requestOverlay();
        } else if (g.type === 'crop') {
            const crop = g.currentRect;
            editor.setCropBoth(crop && crop.w >= 1 && crop.h >= 1 ? crop : null);
            editor.bump();
            editor.requestOverlay();
        }
        editor.refreshCursor();
        editor.requestOverlay();
    }

    function onOverlayPointerUp(e: React.PointerEvent<HTMLCanvasElement>): void {
        const g = editor.gesture;
        if (!g) {
            return;
        }
        if (g.type !== 'pan') {
            updateGestureFromEvent(e);
        }
        finishGesture();
    }

    function onOverlayPointerLeave(): void {
        if (editor.gesture) {
            return;
        }
        editor.pointer = { x: 0, y: 0, inside: false };
        if (editor.coordsRef.current) {
            editor.coordsRef.current.textContent = '–, –';
        }
        editor.requestOverlay();
    }

    return {
        startStroke,
        startMove,
        startPan,
        sampleColorAt,
        applyBucket,
        updateGestureFromEvent,
        onOverlayPointerDown,
        onOverlayPointerMove,
        finishGesture,
        onOverlayPointerUp,
        onOverlayPointerLeave
    };
}
