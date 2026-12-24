import type { Editor } from './Editor';
import type { Layer, Settings, Toast, ToolId } from '../types';
import { DEFAULT_SETTINGS, TOOL_BY_ID } from '../lib/constants';
import { clamp } from '../lib/pure';
import { blendLabel, createDocument } from '../lib/canvas';

export function createRuntime(notify: () => void): Editor {
    const editor = {
        notify,
        revision: 0,
        doc: createDocument({ name: 'Untitled', width: 1000, height: 700, background: '#ffffff' }),
        history: { entries: [], index: -1 },
        settings: { ...DEFAULT_SETTINGS },
        view: { zoom: 1, panX: 0, panY: 0 },
        selection: null,
        cropRect: null,
        modal: null,
        toasts: [],
        adjustValues: { brightness: 0, contrast: 0, saturation: 0, hue: 0, blur: 0 },
        renaming: null,
        renameCancel: false,
        cursorMode: 'default',
        textFocusTick: 0,

        compositeCanvasRef: { current: null },
        overlayCanvasRef: { current: null },
        viewportRef: { current: null },
        coordsRef: { current: null },
        textInputRef: { current: null },
        primaryInputRef: { current: null },
        secondaryInputRef: { current: null },
        openFileInputRef: { current: null },
        placeFileInputRef: { current: null },

        adjustSession: null,
        gesture: null,
        previewRect: null,
        pointer: { x: 0, y: 0, inside: false },
        space: false,
        ants: 0,
        textSession: null,
        opacityGesture: null,
        raf: 0,
        overlayRaf: 0,
        toastCounter: 0
    } as unknown as Editor;

    editor.bump = () => {
        editor.revision += 1;
        editor.notify();
    };

    editor.toast = (message: string, kind?: Toast['kind']) => {
        editor.toastCounter += 1;
        const id = editor.toastCounter;
        editor.addToastItem({ id, message, kind: kind || 'info' });
        setTimeout(() => {
            editor.removeToastItem(id);
        }, 3600);
    };

    editor.addToastItem = (item: Toast) => {
        editor.toasts = editor.toasts.concat([item]);
        editor.bump();
    };

    editor.removeToastItem = (id: number) => {
        editor.toasts = editor.toasts.filter((t) => t.id !== id);
        editor.bump();
    };

    editor.applySettings = (next: Settings) => {
        editor.settings = next;
        editor.bump();
    };

    editor.updateSetting = <K extends keyof Settings>(key: K, value: Settings[K]) => {
        const next: Settings = { ...editor.settings };
        next[key] = value;
        editor.applySettings(next);
        editor.requestOverlay();
    };

    editor.setTool = (tool: ToolId) => {
        if (!TOOL_BY_ID[tool] || editor.settings.tool === tool) {
            return;
        }
        if (document.activeElement && (document.activeElement as HTMLElement).blur) {
            (document.activeElement as HTMLElement).blur();
        }
        editor.textSession = null;
        editor.updateSetting('tool', tool);
        editor.refreshCursor();
    };

    editor.swapColors = () => {
        const cur = editor.settings;
        editor.applySettings({ ...cur, primary: cur.secondary, secondary: cur.primary });
        editor.requestOverlay();
    };

    editor.resetColors = () => {
        editor.applySettings({ ...editor.settings, primary: '#000000', secondary: '#ffffff' });
        editor.requestOverlay();
    };

    editor.adjustBrushSize = (direction: number) => {
        const cur = editor.settings;
        const key = cur.tool === 'eraser' ? 'eraserSize' : 'brushSize';
        const size = cur[key];
        const step = Math.max(1, Math.round(size * 0.12));
        editor.updateSetting(key, clamp(size + direction * step, 1, 500));
    };

    editor.blendLabelFor = (mode: string) => blendLabel(mode);

    editor.setSelectionBoth = (rect) => {
        editor.selection = rect;
        editor.bump();
    };

    editor.setCropBoth = (rect) => {
        editor.cropRect = rect;
        editor.bump();
    };

    editor.selectAll = () => {
        const doc = editor.doc;
        editor.setSelectionBoth({ x: 0, y: 0, w: doc.width, h: doc.height });
        editor.requestOverlay();
        editor.bump();
    };

    editor.clearSelectionAction = () => {
        if (!editor.selection) {
            return;
        }
        editor.setSelectionBoth(null);
        editor.requestOverlay();
        editor.bump();
    };

    editor.setModal = (modal) => {
        editor.modal = modal;
        editor.bump();
    };

    editor.setRenaming = (value) => {
        editor.renaming = value;
        editor.bump();
    };

    editor.setAdjustValues = (values) => {
        editor.adjustValues = values;
        editor.bump();
    };

    editor.setCursorMode = (mode: string) => {
        if (editor.cursorMode === mode) {
            return;
        }
        editor.cursorMode = mode;
        editor.bump();
    };

    editor.incrementTextFocus = () => {
        editor.textFocusTick += 1;
        editor.bump();
    };

    editor.getActiveLayer = () => {
        const doc = editor.doc;
        for (const layer of doc.layers) {
            if (layer.id === doc.activeLayerId) {
                return layer;
            }
        }
        return null;
    };

    editor.activeLayerIndex = () => {
        const doc = editor.doc;
        for (let i = 0; i < doc.layers.length; i++) {
            if (doc.layers[i].id === doc.activeLayerId) {
                return i;
            }
        }
        return -1;
    };

    editor.insertLayerAboveActive = (layer: Layer, doc) => {
        let idx = -1;
        for (let i = 0; i < doc.layers.length; i++) {
            if (doc.layers[i].id === doc.activeLayerId) {
                idx = i;
                break;
            }
        }
        if (idx === -1) {
            doc.layers.push(layer);
        } else {
            doc.layers.splice(idx + 1, 0, layer);
        }
    };

    return editor;
}
