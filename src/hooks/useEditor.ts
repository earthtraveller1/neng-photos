import { useEffect, useLayoutEffect, useReducer, useRef } from 'react';
import type { Editor } from '../editor/Editor';
import { createEditor } from '../editor/createEditor';
import { clamp } from '../lib/pure';
import { ZOOM_MAX, ZOOM_MIN } from '../lib/constants';

export function useEditor(): Editor {
    const [, forceRender] = useReducer((n: number) => n + 1, 0);
    const editorRef = useRef<Editor | null>(null);
    if (!editorRef.current) {
        editorRef.current = createEditor(() => {});
    }
    const editor = editorRef.current;
    editor.notify = () => forceRender();

    // Initial document setup, drawn once the canvases are mounted.
    useLayoutEffect(() => {
        editor.pushHistory('New document');
        editor.fitView();
        editor.renderCompositeNow();
        editor.drawOverlayNow();
        editor.bump();
        return () => {
            if (editor.raf) {
                cancelAnimationFrame(editor.raf);
                editor.raf = 0;
            }
            if (editor.overlayRaf) {
                cancelAnimationFrame(editor.overlayRaf);
                editor.overlayRaf = 0;
            }
        };
    }, [editor]);

    // Marching-ants animation while a selection exists.
    useEffect(() => {
        if (!editor.selection) {
            return undefined;
        }
        let raf = 0;
        const start = performance.now();
        function loop(now: number): void {
            editor.ants = ((now - start) / 60) % 8;
            editor.drawOverlayNow();
            raf = requestAnimationFrame(loop);
        }
        raf = requestAnimationFrame(loop);
        return () => {
            cancelAnimationFrame(raf);
        };
    }, [editor, editor.selection]);

    // Wheel zoom around the pointer.
    useEffect(() => {
        const vp = editor.viewportRef.current;
        if (!vp) {
            return undefined;
        }
        const viewport = vp;
        function onWheel(e: WheelEvent): void {
            const vp = viewport;
            e.preventDefault();
            let delta = e.deltaY;
            if (e.deltaMode === 1) {
                delta *= 16;
            } else if (e.deltaMode === 2) {
                delta *= 400;
            }
            const cur = editor.view;
            const factor = Math.exp(-delta * 0.0015);
            const nextZoom = clamp(cur.zoom * factor, ZOOM_MIN, ZOOM_MAX);
            if (nextZoom === cur.zoom) {
                return;
            }
            const rect = vp.getBoundingClientRect();
            const rx = e.clientX - rect.left;
            const ry = e.clientY - rect.top;
            const docX = (rx - cur.panX) / cur.zoom;
            const docY = (ry - cur.panY) / cur.zoom;
            editor.setViewBoth({ zoom: nextZoom, panX: rx - docX * nextZoom, panY: ry - docY * nextZoom });
        }
        vp.addEventListener('wheel', onWheel, { passive: false });
        return () => {
            vp.removeEventListener('wheel', onWheel);
        };
    }, [editor]);

    // Deferred: the browser's mousedown default action on the canvas can
    // blur the freshly-focused textarea right after a click.
    useEffect(() => {
        if (!editor.textFocusTick) {
            return undefined;
        }
        const timer = setTimeout(() => {
            const layer = editor.getActiveLayer();
            if (layer && layer.type === 'text' && editor.textInputRef.current) {
                const el = editor.textInputRef.current;
                el.focus();
                if (el.select) {
                    el.select();
                }
            }
        }, 0);
        return () => {
            clearTimeout(timer);
        };
    }, [editor, editor.textFocusTick]);

    // Global keyboard shortcuts.
    useEffect(() => {
        function onKeyDown(e: KeyboardEvent): void {
            editor.handleKeyDown(e);
        }
        function onKeyUp(e: KeyboardEvent): void {
            editor.handleKeyUp(e);
        }
        function onBlur(): void {
            editor.handleWindowBlur();
        }
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        window.addEventListener('blur', onBlur);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
            window.removeEventListener('blur', onBlur);
        };
    }, [editor]);

    return editor;
}
