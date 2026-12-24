import type { Editor } from './Editor';
import type { Point, ViewState } from '../types';
import { clamp } from '../lib/pure';
import { ZOOM_MAX, ZOOM_MIN } from '../lib/constants';

export function createViewActions(editor: Editor) {
    function setViewBoth(next: ViewState): void {
        const v: ViewState = {
            zoom: clamp(next.zoom, ZOOM_MIN, ZOOM_MAX),
            panX: next.panX,
            panY: next.panY
        };
        editor.view = v;
        editor.bump();
    }

    function fitView(): void {
        const vp = editor.viewportRef.current;
        const doc = editor.doc;
        if (!vp || !doc) {
            return;
        }
        const vw = vp.clientWidth || 800;
        const vh = vp.clientHeight || 600;
        const pad = 40;
        const z = clamp(Math.min((vw - pad * 2) / doc.width, (vh - pad * 2) / doc.height), ZOOM_MIN, 1);
        setViewBoth({
            zoom: z,
            panX: Math.round((vw - doc.width * z) / 2),
            panY: Math.round((vh - doc.height * z) / 2)
        });
    }

    function zoomAtClient(clientX: number, clientY: number, nextZoom: number): void {
        const vp = editor.viewportRef.current;
        if (!vp) {
            return;
        }
        const rect = vp.getBoundingClientRect();
        const cur = editor.view;
        const z = clamp(nextZoom, ZOOM_MIN, ZOOM_MAX);
        if (z === cur.zoom) {
            return;
        }
        const rx = clientX - rect.left;
        const ry = clientY - rect.top;
        const docX = (rx - cur.panX) / cur.zoom;
        const docY = (ry - cur.panY) / cur.zoom;
        setViewBoth({ zoom: z, panX: rx - docX * z, panY: ry - docY * z });
    }

    function zoomBy(factor: number): void {
        const vp = editor.viewportRef.current;
        if (!vp) {
            return;
        }
        const rect = vp.getBoundingClientRect();
        zoomAtClient(rect.left + rect.width / 2, rect.top + rect.height / 2, editor.view.zoom * factor);
    }

    function zoomIn(): void {
        zoomBy(1.25);
    }

    function zoomOut(): void {
        zoomBy(0.8);
    }

    function setZoom100(): void {
        const vp = editor.viewportRef.current;
        if (!vp) {
            return;
        }
        const rect = vp.getBoundingClientRect();
        zoomAtClient(rect.left + rect.width / 2, rect.top + rect.height / 2, 1);
    }

    function getDocPoint(e: { clientX: number; clientY: number }): Point {
        const ov = editor.overlayCanvasRef.current;
        const doc = editor.doc;
        if (!ov || !doc) {
            return { x: 0, y: 0 };
        }
        const rect = ov.getBoundingClientRect();
        if (!rect.width || !rect.height) {
            return { x: 0, y: 0 };
        }
        return {
            x: (e.clientX - rect.left) * (doc.width / rect.width),
            y: (e.clientY - rect.top) * (doc.height / rect.height)
        };
    }

    function clampPoint(pt: Point): Point {
        const doc = editor.doc;
        return { x: clamp(pt.x, 0, doc.width), y: clamp(pt.y, 0, doc.height) };
    }

    function insideDoc(pt: Point): boolean {
        const doc = editor.doc;
        return pt.x >= 0 && pt.y >= 0 && pt.x < doc.width && pt.y < doc.height;
    }

    function isOverCanvas(e: { clientX: number; clientY: number }): boolean {
        const ov = editor.overlayCanvasRef.current;
        if (!ov) {
            return false;
        }
        const rect = ov.getBoundingClientRect();
        return e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
    }

    function computeCursor(): string {
        const s = editor.settings;
        const g = editor.gesture;
        if (g && g.type === 'pan') {
            return 'grabbing';
        }
        if (editor.space) {
            return 'grab';
        }
        if (g && g.type === 'move') {
            return 'grabbing';
        }
        switch (s.tool) {
            case 'move':
                return 'move';
            case 'brush':
            case 'eraser':
                return 'none';
            case 'text':
                return 'text';
            case 'zoom':
                return 'zoom-in';
            case 'hand':
                return 'grab';
            default:
                return 'crosshair';
        }
    }

    function refreshCursor(): void {
        editor.setCursorMode(computeCursor());
    }

    return {
        setViewBoth,
        fitView,
        zoomAtClient,
        zoomBy,
        zoomIn,
        zoomOut,
        setZoom100,
        getDocPoint,
        clampPoint,
        insideDoc,
        isOverCanvas,
        computeCursor,
        refreshCursor
    };
}
