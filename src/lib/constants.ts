import { BLEND_MODES } from './pure';
import type { Settings, ToolId, ToolMeta } from '../types';

export const MAX_HISTORY = 20;
export const MAX_IMAGE_DIM = 2400;
export const ZOOM_MIN = 0.05;
export const ZOOM_MAX = 8;

export const FONT_FAMILIES = [
    { value: 'Arial, Helvetica, sans-serif', label: 'Arial' },
    { value: 'Georgia, serif', label: 'Georgia' },
    { value: '"Times New Roman", Times, serif', label: 'Times New Roman' },
    { value: '"Courier New", Courier, monospace', label: 'Courier New' },
    { value: 'Verdana, Geneva, sans-serif', label: 'Verdana' },
    { value: 'Impact, sans-serif', label: 'Impact' },
    { value: '"Trebuchet MS", sans-serif', label: 'Trebuchet MS' },
    { value: 'system-ui, -apple-system, sans-serif', label: 'System' }
];

export const TOOL_GROUPS: ToolId[][] = [
    ['move', 'marquee'],
    ['brush', 'eraser', 'bucket', 'gradient', 'eyedropper'],
    ['rect', 'ellipse', 'line', 'text'],
    ['crop', 'hand', 'zoom']
];

export const TOOLS: ToolMeta[] = [
    { id: 'move', label: 'Move', shortcut: 'V', icon: 'move', hint: 'Drag to move the active layer. Arrow keys nudge (Shift = 10px).' },
    { id: 'marquee', label: 'Rectangular Marquee', shortcut: 'M', icon: 'marquee', hint: 'Drag to select a rectangular region. Ctrl+A selects all, Ctrl+D deselects.' },
    { id: 'brush', label: 'Brush', shortcut: 'B', icon: 'brush', hint: 'Drag on the canvas to paint with the primary color.' },
    { id: 'eraser', label: 'Eraser', shortcut: 'E', icon: 'eraser', hint: 'Drag to erase pixels from the active layer.' },
    { id: 'bucket', label: 'Paint Bucket', shortcut: 'G', icon: 'bucket', hint: 'Click to fill contiguous similar-colored pixels with the primary color.' },
    { id: 'gradient', label: 'Gradient', shortcut: 'R', icon: 'gradient', hint: 'Drag from the gradient start to its end point.' },
    { id: 'eyedropper', label: 'Eyedropper', shortcut: 'I', icon: 'eyedropper', hint: 'Click the canvas to sample a color from the composite image.' },
    { id: 'rect', label: 'Rectangle', shortcut: 'U', icon: 'rect', hint: 'Drag to draw a rectangle. Hold Shift for a square.' },
    { id: 'ellipse', label: 'Ellipse', shortcut: 'O', icon: 'ellipse', hint: 'Drag to draw an ellipse. Hold Shift for a circle.' },
    { id: 'line', label: 'Line', shortcut: 'L', icon: 'line', hint: 'Drag to draw a line. Hold Shift to snap to 45° angles.' },
    { id: 'text', label: 'Text', shortcut: 'T', icon: 'text', hint: 'Click the canvas to add a text layer, then type in the options bar.' },
    { id: 'crop', label: 'Crop', shortcut: 'C', icon: 'crop', hint: 'Drag a crop region, then press Enter to apply or Esc to cancel.' },
    { id: 'hand', label: 'Hand', shortcut: 'H', icon: 'hand', hint: 'Drag to pan the canvas. Hold Space with any tool to pan temporarily.' },
    { id: 'zoom', label: 'Zoom', shortcut: 'Z', icon: 'zoom', hint: 'Click to zoom in, Alt-click to zoom out. The mouse wheel also zooms.' }
];

export const TOOL_BY_ID: Record<string, ToolMeta> = {};
export const TOOL_SHORTCUTS: Record<string, ToolId> = {};
for (const tool of TOOLS) {
    TOOL_BY_ID[tool.id] = tool;
    TOOL_SHORTCUTS[tool.shortcut.toLowerCase()] = tool.id;
}

export const DEFAULT_SETTINGS: Settings = {
    tool: 'brush',
    primary: '#000000',
    secondary: '#ffffff',
    brushSize: 24,
    brushHardness: 70,
    brushOpacity: 100,
    eraserSize: 40,
    eraserOpacity: 100,
    bucketTolerance: 32,
    gradientType: 'linear',
    gradientToSecondary: false,
    shapeFill: true,
    shapeStroke: true,
    shapeStrokeWidth: 4,
    lineWidth: 4,
    fontFamily: FONT_FAMILIES[0].value,
    fontSize: 48,
    bold: false,
    italic: false
};

export { BLEND_MODES };
