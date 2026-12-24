import type { Editor } from './Editor';
import { TOOL_SHORTCUTS } from '../lib/constants';

export function createShortcutActions(editor: Editor) {
    function handleEscape(e?: KeyboardEvent): void {
        const target = e && (e.target as HTMLElement | null);
        if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.tagName === 'SELECT')) {
            target.blur();
            return;
        }
        if (editor.cropRect) {
            editor.cancelCrop();
            return;
        }
        if (editor.selection) {
            editor.setSelectionBoth(null);
            editor.requestOverlay();
            editor.bump();
            return;
        }
        const g = editor.gesture;
        if (g && (g.type === 'shape' || g.type === 'gradient' || g.type === 'move')) {
            g.layer!.ctx.putImageData(g.orig!, 0, 0);
            editor.gesture = null;
            editor.requestRender();
            editor.refreshCursor();
            editor.requestOverlay();
        }
    }

    function isTypingTarget(target: EventTarget | null): boolean {
        if (!target) {
            return false;
        }
        const el = target as HTMLElement;
        const tag = el.tagName;
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!el.isContentEditable;
    }

    function handleKeyDown(e: KeyboardEvent): void {
        if (editor.modal) {
            return;
        }
        if (e.key === 'Escape') {
            handleEscape(e);
            return;
        }
        const typing = isTypingTarget(e.target);
        if (e.code === 'Space' && !typing) {
            if (!editor.space) {
                editor.space = true;
                editor.refreshCursor();
            }
            e.preventDefault();
            return;
        }
        if (typing) {
            return;
        }
        if (e.key === '?') {
            e.preventDefault();
            editor.setModal({ type: 'shortcuts' });
            return;
        }
        const mod = e.ctrlKey || e.metaKey;
        const key = e.key.toLowerCase();
        if (mod) {
            if (key === 'z') {
                e.preventDefault();
                if (e.shiftKey) {
                    editor.redo();
                } else {
                    editor.undo();
                }
                return;
            }
            if (key === 'y') {
                e.preventDefault();
                editor.redo();
                return;
            }
            if (key === 's') {
                e.preventDefault();
                if (e.shiftKey) {
                    editor.setModal({ type: 'save' });
                } else {
                    editor.quickSave();
                }
                return;
            }
            if (key === 'o') {
                e.preventDefault();
                editor.triggerOpenFile();
                return;
            }
            if (key === 'n') {
                e.preventDefault();
                if (e.shiftKey) {
                    editor.addLayer();
                } else {
                    editor.setModal({ type: 'new' });
                }
                return;
            }
            if (key === 'j') {
                e.preventDefault();
                editor.duplicateLayer();
                return;
            }
            if (key === 'e') {
                e.preventDefault();
                editor.mergeDown();
                return;
            }
            if (key === 'd') {
                e.preventDefault();
                editor.clearSelectionAction();
                return;
            }
            if (key === 'a') {
                e.preventDefault();
                editor.selectAll();
                return;
            }
            if (key === 'i') {
                e.preventDefault();
                editor.applyPixelFilter('invert');
                return;
            }
            if (key === 'u') {
                e.preventDefault();
                editor.openAdjustments();
                return;
            }
            if (key === '0') {
                e.preventDefault();
                editor.fitView();
                return;
            }
            if (key === '1') {
                e.preventDefault();
                editor.setZoom100();
                return;
            }
            if (key === '=' || key === '+') {
                e.preventDefault();
                editor.zoomIn();
                return;
            }
            if (key === '-') {
                e.preventDefault();
                editor.zoomOut();
                return;
            }
            return;
        }
        if (e.altKey) {
            if (e.key === 'Backspace' || e.key === 'Delete') {
                e.preventDefault();
                editor.fillWithPrimary();
            }
            return;
        }
        if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault();
            editor.clearPixels();
            return;
        }
        if (e.key === 'Enter') {
            if (editor.cropRect) {
                e.preventDefault();
                editor.confirmCrop();
            }
            return;
        }
        if (e.key === '[') {
            e.preventDefault();
            editor.adjustBrushSize(-1);
            return;
        }
        if (e.key === ']') {
            e.preventDefault();
            editor.adjustBrushSize(1);
            return;
        }
        if (e.key.indexOf('Arrow') === 0) {
            e.preventDefault();
            editor.nudge(e.key, e.shiftKey ? 10 : 1);
            return;
        }
        if (key === 'x') {
            editor.swapColors();
            return;
        }
        if (key === 'd') {
            editor.resetColors();
            return;
        }
        if (TOOL_SHORTCUTS[key]) {
            editor.setTool(TOOL_SHORTCUTS[key]);
        }
    }

    function handleKeyUp(e: KeyboardEvent): void {
        if (e.code === 'Space') {
            editor.space = false;
            editor.refreshCursor();
        }
    }

    function handleWindowBlur(): void {
        editor.space = false;
        editor.refreshCursor();
    }

    return {
        handleEscape,
        handleKeyDown,
        handleKeyUp,
        handleWindowBlur
    };
}
