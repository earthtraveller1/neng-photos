/* global React, ReactDOM, NengPure */
/*
 * Neng Photos — core helpers, icons and reusable UI components.
 * Loaded before app.jsx (compiled in-browser by Babel).
 */
(function () {
    'use strict';

    var React = window.React;
    var ReactDOM = window.ReactDOM;
    var NengPure = window.NengPure;

    var useState = React.useState;
    var useEffect = React.useEffect;
    var useRef = React.useRef;

    var clamp = NengPure.clamp;
    var hexToRgb = NengPure.hexToRgb;
    var rgbToHex = NengPure.rgbToHex;
    var applyAdjustments = NengPure.applyAdjustments;
    var clampRectToDoc = NengPure.clampRectToDoc;

    // ---- Constants -------------------------------------------------------

    var MAX_HISTORY = 20;
    var MAX_IMAGE_DIM = 2400;
    var ZOOM_MIN = 0.05;
    var ZOOM_MAX = 8;

    var FONT_FAMILIES = [
        { value: 'Arial, Helvetica, sans-serif', label: 'Arial' },
        { value: 'Georgia, serif', label: 'Georgia' },
        { value: '"Times New Roman", Times, serif', label: 'Times New Roman' },
        { value: '"Courier New", Courier, monospace', label: 'Courier New' },
        { value: 'Verdana, Geneva, sans-serif', label: 'Verdana' },
        { value: 'Impact, sans-serif', label: 'Impact' },
        { value: '"Trebuchet MS", sans-serif', label: 'Trebuchet MS' },
        { value: 'system-ui, -apple-system, sans-serif', label: 'System' }
    ];

    var TOOL_GROUPS = [
        ['move', 'marquee'],
        ['brush', 'eraser', 'bucket', 'gradient', 'eyedropper'],
        ['rect', 'ellipse', 'line', 'text'],
        ['crop', 'hand', 'zoom']
    ];

    var TOOLS = [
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

    var TOOL_BY_ID = {};
    var TOOL_SHORTCUTS = {};
    TOOLS.forEach(function (tool) {
        TOOL_BY_ID[tool.id] = tool;
        TOOL_SHORTCUTS[tool.shortcut.toLowerCase()] = tool.id;
    });

    var DEFAULT_SETTINGS = {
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

    // ---- Icons -----------------------------------------------------------

    var ICONS = {
        move: (
            <React.Fragment>
                <path d="M12 2v20M2 12h20" />
                <path d="M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3" />
            </React.Fragment>
        ),
        marquee: <rect x="3" y="3" width="18" height="18" rx="1" strokeDasharray="4 3" />,
        brush: (
            <React.Fragment>
                <path d="M17 3l4 4-8 8-4-4z" />
                <path d="M9 11c-2.5 0-4 1.7-4 4 0 2-1 3-2 3.5 4.5 2 10 0 10-5.5" />
            </React.Fragment>
        ),
        eraser: (
            <React.Fragment>
                <path d="M8 21h13" />
                <path d="M4.5 15.5l9.5-9.5a1.8 1.8 0 012.5 0l3 3a1.8 1.8 0 010 2.5L11 20H7z" />
                <path d="M9.5 10.5l4.5 4.5" />
            </React.Fragment>
        ),
        bucket: (
            <React.Fragment>
                <path d="M11 3l8 8-6.5 6.5a2 2 0 01-2.8 0L4 11.8a2 2 0 010-2.8z" />
                <path d="M8 7l3 3" />
                <path d="M20 14s2 2.4 2 3.8a2 2 0 01-4 0C18 16.4 20 14 20 14z" />
            </React.Fragment>
        ),
        eyedropper: (
            <React.Fragment>
                <path d="M14.5 4.5l5 5" />
                <path d="M13 6l5 5-8 8H6v-4z" />
                <path d="M16.5 2.5a2.1 2.1 0 013 3l-1.5 1.5-3-3z" />
            </React.Fragment>
        ),
        gradient: (
            <React.Fragment>
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <path d="M4 18l15-13M9 19l10-9M14 19l5-4" />
            </React.Fragment>
        ),
        rect: <rect x="4" y="5" width="16" height="14" rx="1" />,
        ellipse: <ellipse cx="12" cy="12" rx="9" ry="7" />,
        line: <path d="M4 20L20 4" />,
        text: (
            <React.Fragment>
                <path d="M5 5h14M12 5v14M9 19h6" />
            </React.Fragment>
        ),
        crop: (
            <React.Fragment>
                <path d="M6 2v16h16" />
                <path d="M2 6h16v16" />
            </React.Fragment>
        ),
        hand: <path d="M8 12V5.5a1.5 1.5 0 013 0V11m0-6.5V4a1.5 1.5 0 013 0v7m0-5a1.5 1.5 0 013 0v7m0-3a1.5 1.5 0 013 0v6c0 4-2.6 6-6 6-2.5 0-4.2-.8-5.8-2.5L5 15.5a1.6 1.6 0 012.4-2.1L8 14" />,
        zoom: (
            <React.Fragment>
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-4-4M8 11h6M11 8v6" />
            </React.Fragment>
        ),
        eye: (
            <React.Fragment>
                <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6z" />
                <circle cx="12" cy="12" r="2.6" />
            </React.Fragment>
        ),
        eyeOff: (
            <React.Fragment>
                <path d="M3 3l18 18" />
                <path d="M10.6 6.2A9.9 9.9 0 0112 6c6.4 0 10 6 10 6a17 17 0 01-3.3 3.9M6.6 7.7A16.6 16.6 0 002 12s3.6 6 10 6c1.4 0 2.7-.3 3.8-.8" />
            </React.Fragment>
        ),
        plus: <path d="M12 5v14M5 12h14" />,
        duplicate: (
            <React.Fragment>
                <rect x="8" y="8" width="12" height="12" rx="2" />
                <path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2" />
            </React.Fragment>
        ),
        trash: (
            <React.Fragment>
                <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
            </React.Fragment>
        ),
        up: <path d="M12 19V5M6 11l6-6 6 6" />,
        down: <path d="M12 5v14M6 13l6 6 6-6" />,
        mergeDown: (
            <React.Fragment>
                <path d="M12 3v10M8 9l4 4 4-4M5 20h14" />
            </React.Fragment>
        ),
        undo: (
            <React.Fragment>
                <path d="M9 14L4 9l5-5" />
                <path d="M4 9h10a6 6 0 010 12h-3" />
            </React.Fragment>
        ),
        redo: (
            <React.Fragment>
                <path d="M15 14l5-5-5-5" />
                <path d="M20 9H10a6 6 0 000 12h3" />
            </React.Fragment>
        ),
        swap: (
            <React.Fragment>
                <path d="M7 4L3 8l4 4" />
                <path d="M3 8h13a4 4 0 014 4" />
                <path d="M17 20l4-4-4-4" />
                <path d="M21 16H8a4 4 0 01-4-4" />
            </React.Fragment>
        ),
        flipH: (
            <React.Fragment>
                <path d="M12 3v18" strokeDasharray="2 3" />
                <path d="M9 7L3 17h6zM15 7l6 10h-6z" />
            </React.Fragment>
        ),
        flipV: (
            <React.Fragment>
                <path d="M3 12h18" strokeDasharray="2 3" />
                <path d="M7 9l10-6v6zM7 15l10 6v-6z" />
            </React.Fragment>
        ),
        rotateCcw: (
            <React.Fragment>
                <path d="M3 5v6h6" />
                <path d="M4.5 15a8 8 0 101.8-8.3L3 10" />
            </React.Fragment>
        ),
        rotateCw: (
            <React.Fragment>
                <path d="M21 5v6h-6" />
                <path d="M19.5 15a8 8 0 11-1.8-8.3L21 10" />
            </React.Fragment>
        ),
        zoomIn: (
            <React.Fragment>
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-4-4M8 11h6M11 8v6" />
            </React.Fragment>
        ),
        zoomOut: (
            <React.Fragment>
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-4-4M8 11h6" />
            </React.Fragment>
        ),
        fit: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
        sliders: (
            <React.Fragment>
                <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
                <circle cx="16" cy="7" r="2" />
                <circle cx="8" cy="17" r="2" />
            </React.Fragment>
        ),
        invert: (
            <React.Fragment>
                <circle cx="12" cy="12" r="9" />
                <path d="M12 3v18a9 9 0 000-18z" fill="currentColor" stroke="none" />
            </React.Fragment>
        ),
        save: (
            <React.Fragment>
                <path d="M5 3h11l4 4v14H5z" />
                <path d="M8 3v6h7V3M8 21v-7h8v7" />
            </React.Fragment>
        ),
        folder: <path d="M3 6a2 2 0 012-2h4l2 2h8a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2z" />,
        image: (
            <React.Fragment>
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <circle cx="8.5" cy="9.5" r="1.5" />
                <path d="M21 16l-5-5-8 7" />
            </React.Fragment>
        ),
        download: (
            <React.Fragment>
                <path d="M12 3v12M7 11l5 5 5-5M4 21h16" />
            </React.Fragment>
        ),
        close: <path d="M6 6l12 12M18 6L6 18" />,
        check: <path d="M5 12l5 5L20 7" />,
        resize: (
            <React.Fragment>
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M9 15l6-6M15 15V9H9" />
            </React.Fragment>
        )
    };

    // ---- Small helper functions -----------------------------------------

    var idCounter = 0;

    function makeId(prefix) {
        idCounter += 1;
        return (prefix || 'layer') + '-' + Date.now().toString(36) + '-' + idCounter.toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    }

    function createCanvas(width, height) {
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width));
        canvas.height = Math.max(1, Math.round(height));
        return canvas;
    }

    function createLayerObject(options) {
        var opts = options || {};
        var canvas = createCanvas(opts.width, opts.height);
        var ctx = canvas.getContext('2d', { willReadFrequently: true });
        return {
            id: opts.id || makeId('layer'),
            name: opts.name || 'Layer',
            visible: opts.visible !== undefined ? !!opts.visible : true,
            opacity: opts.opacity !== undefined ? opts.opacity : 1,
            blendMode: opts.blendMode || 'source-over',
            type: opts.type === 'text' ? 'text' : 'raster',
            text: opts.text || null,
            rev: 0,
            canvas: canvas,
            ctx: ctx
        };
    }

    function createDocument(options) {
        var opts = options || {};
        var width = Math.max(1, Math.round(opts.width || 1000));
        var height = Math.max(1, Math.round(opts.height || 700));
        var background = opts.background === undefined ? '#ffffff' : opts.background;
        var doc = {
            name: opts.name || 'Untitled',
            width: width,
            height: height,
            layers: [],
            activeLayerId: null,
            projectId: null,
            layerCounter: background === 'transparent' ? 1 : 0
        };
        var layer = createLayerObject({
            name: background === 'transparent' ? 'Layer 1' : 'Background',
            width: width,
            height: height
        });
        if (background !== 'transparent') {
            layer.ctx.fillStyle = background;
            layer.ctx.fillRect(0, 0, width, height);
            layer.rev = 1;
        }
        doc.layers.push(layer);
        doc.activeLayerId = layer.id;
        return doc;
    }

    function touchLayer(layer) {
        layer.rev += 1;
    }

    function stripExtension(name) {
        return String(name || '').replace(/\.[^.]+$/, '');
    }

    function blendLabel(value) {
        for (var i = 0; i < NengPure.BLEND_MODES.length; i++) {
            if (NengPure.BLEND_MODES[i].value === value) {
                return NengPure.BLEND_MODES[i].label;
            }
        }
        return value;
    }

    var scratchCtx = null;

    function getScratchCtx() {
        if (!scratchCtx) {
            scratchCtx = createCanvas(16, 16).getContext('2d');
        }
        return scratchCtx;
    }

    function makeFont(text) {
        return (text.italic ? 'italic ' : '') + (text.bold ? 'bold ' : '') + Math.max(1, text.fontSize) + 'px ' + text.fontFamily;
    }

    function measureTextBounds(text) {
        var ctx = getScratchCtx();
        ctx.font = makeFont(text);
        var lines = String(text.content == null ? '' : text.content).split('\n');
        var lineHeight = Math.round(text.fontSize * 1.25);
        var maxW = 0;
        for (var i = 0; i < lines.length; i++) {
            var measured = ctx.measureText(lines[i] || ' ');
            if (measured.width > maxW) {
                maxW = measured.width;
            }
        }
        return {
            x: text.x,
            y: text.y,
            w: Math.max(6, Math.ceil(maxW)),
            h: Math.max(lineHeight, lines.length * lineHeight)
        };
    }

    function rasterizeTextLayer(layer) {
        var text = layer.text;
        var ctx = layer.ctx;
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
        ctx.font = makeFont(text);
        ctx.textBaseline = 'top';
        ctx.fillStyle = text.color;
        var lines = String(text.content == null ? '' : text.content).split('\n');
        var lineHeight = Math.round(text.fontSize * 1.25);
        for (var i = 0; i < lines.length; i++) {
            if (lines[i]) {
                ctx.fillText(lines[i], text.x, text.y + i * lineHeight);
            }
        }
        ctx.restore();
        text.bounds = measureTextBounds(text);
    }

    function contentBounds(layer) {
        var width = layer.canvas.width;
        var height = layer.canvas.height;
        if (width <= 0 || height <= 0) {
            return null;
        }
        var data = layer.ctx.getImageData(0, 0, width, height).data;
        var minX = width;
        var minY = height;
        var maxX = -1;
        var maxY = -1;
        for (var y = 0; y < height; y++) {
            var row = y * width;
            for (var x = 0; x < width; x++) {
                if (data[(row + x) * 4 + 3] !== 0) {
                    if (x < minX) { minX = x; }
                    if (x > maxX) { maxX = x; }
                    if (y < minY) { minY = y; }
                    if (y > maxY) { maxY = y; }
                }
            }
        }
        if (maxX < 0) {
            return null;
        }
        return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
    }

    // ---- Drawing primitives ---------------------------------------------

    function drawDab(ctx, x, y, p) {
        var radius = Math.max(0.5, p.size / 2);
        ctx.save();
        if (p.clip) {
            ctx.beginPath();
            ctx.rect(p.clip.x, p.clip.y, p.clip.w, p.clip.h);
            ctx.clip();
        }
        ctx.globalAlpha = clamp(p.opacity, 0, 1);
        ctx.globalCompositeOperation = p.erase ? 'destination-out' : 'source-over';
        if (p.hardness >= 0.999) {
            ctx.fillStyle = p.erase ? '#000000' : p.hex;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
        } else {
            var inner = Math.max(0, radius * clamp(p.hardness, 0, 1));
            var grad = ctx.createRadialGradient(x, y, inner, x, y, radius);
            if (p.erase) {
                grad.addColorStop(0, 'rgba(0,0,0,1)');
                grad.addColorStop(1, 'rgba(0,0,0,0)');
            } else {
                grad.addColorStop(0, 'rgba(' + p.rgb + ',1)');
                grad.addColorStop(1, 'rgba(' + p.rgb + ',0)');
            }
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    function strokeDabs(ctx, from, to, p) {
        var spacing = Math.max(1, p.size * 0.12);
        var dx = to.x - from.x;
        var dy = to.y - from.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 0.01) {
            return;
        }
        var steps = Math.max(1, Math.ceil(dist / spacing));
        for (var i = 1; i <= steps; i++) {
            var t = i / steps;
            drawDab(ctx, from.x + dx * t, from.y + dy * t, p);
        }
    }

    function drawShape(ctx, shape, start, end, opts) {
        var x = Math.min(start.x, end.x);
        var y = Math.min(start.y, end.y);
        var w = Math.abs(end.x - start.x);
        var h = Math.abs(end.y - start.y);
        ctx.save();
        if (opts.clip) {
            ctx.beginPath();
            ctx.rect(opts.clip.x, opts.clip.y, opts.clip.w, opts.clip.h);
            ctx.clip();
        }
        if (shape === 'line') {
            var ex = end.x;
            var ey = end.y;
            if (opts.constrain) {
                var dx = ex - start.x;
                var dy = ey - start.y;
                var len = Math.sqrt(dx * dx + dy * dy);
                var angle = Math.atan2(dy, dx);
                angle = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
                ex = start.x + Math.cos(angle) * len;
                ey = start.y + Math.sin(angle) * len;
            }
            ctx.strokeStyle = opts.strokeColor;
            ctx.lineWidth = Math.max(1, opts.lineWidth);
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(start.x, start.y);
            ctx.lineTo(ex, ey);
            ctx.stroke();
        } else {
            if (opts.constrain) {
                var size = Math.max(w, h);
                x = end.x < start.x ? start.x - size : start.x;
                y = end.y < start.y ? start.y - size : start.y;
                w = size;
                h = size;
            }
            if (shape === 'ellipse') {
                ctx.beginPath();
                ctx.ellipse(x + w / 2, y + h / 2, Math.max(0, w / 2), Math.max(0, h / 2), 0, 0, Math.PI * 2);
                if (opts.fill) {
                    ctx.fillStyle = opts.fillColor;
                    ctx.fill();
                }
                if (opts.stroke) {
                    ctx.strokeStyle = opts.strokeColor;
                    ctx.lineWidth = Math.max(1, opts.strokeWidth);
                    ctx.stroke();
                }
            } else {
                if (opts.fill) {
                    ctx.fillStyle = opts.fillColor;
                    ctx.fillRect(x, y, w, h);
                }
                if (opts.stroke) {
                    ctx.strokeStyle = opts.strokeColor;
                    ctx.lineWidth = Math.max(1, opts.strokeWidth);
                    ctx.strokeRect(x, y, w, h);
                }
            }
        }
        ctx.restore();
    }

    function drawGradientFill(ctx, start, end, opts) {
        var dx = end.x - start.x;
        var dy = end.y - start.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 0.5) {
            return false;
        }
        ctx.save();
        if (opts.clip) {
            ctx.beginPath();
            ctx.rect(opts.clip.x, opts.clip.y, opts.clip.w, opts.clip.h);
            ctx.clip();
        }
        var grad;
        if (opts.type === 'radial') {
            grad = ctx.createRadialGradient(start.x, start.y, 0, start.x, start.y, dist);
        } else {
            grad = ctx.createLinearGradient(start.x, start.y, end.x, end.y);
        }
        var c1 = hexToRgb(opts.color1);
        grad.addColorStop(0, 'rgba(' + c1.r + ',' + c1.g + ',' + c1.b + ',1)');
        if (opts.toSecondary) {
            var c2 = hexToRgb(opts.color2);
            grad.addColorStop(1, 'rgba(' + c2.r + ',' + c2.g + ',' + c2.b + ',1)');
        } else {
            grad.addColorStop(1, 'rgba(' + c1.r + ',' + c1.g + ',' + c1.b + ',0)');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, opts.width, opts.height);
        ctx.restore();
        return true;
    }

    // ---- Image loading ---------------------------------------------------

    function loadImageFile(file) {
        return new Promise(function (resolve, reject) {
            var url = URL.createObjectURL(file);
            var img = new Image();
            img.onload = function () {
                setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
                resolve(img);
            };
            img.onerror = function () {
                URL.revokeObjectURL(url);
                reject(new Error('Could not load image'));
            };
            img.src = url;
        });
    }

    function drawDataUrlToLayer(layer, dataUrl) {
        return new Promise(function (resolve, reject) {
            var img = new Image();
            img.onload = function () {
                layer.ctx.drawImage(img, 0, 0);
                resolve();
            };
            img.onerror = function () {
                reject(new Error('Could not decode layer image'));
            };
            img.src = dataUrl;
        });
    }

    // ---- Adjustments math ------------------------------------------------

    function buildAdjustedImage(origFull, values, width, height, selection) {
        var src = origFull.data;
        var base;
        var selRect = selection ? clampRectToDoc(selection, width, height) : null;
        if (selRect && selRect.w > 0 && selRect.h > 0) {
            base = new Uint8ClampedArray(src);
            var region = new Uint8ClampedArray(selRect.w * selRect.h * 4);
            for (var row = 0; row < selRect.h; row++) {
                var startIdx = ((selRect.y + row) * width + selRect.x) * 4;
                region.set(src.subarray(startIdx, startIdx + selRect.w * 4), row * selRect.w * 4);
            }
            applyAdjustments(region, values);
            for (var row2 = 0; row2 < selRect.h; row2++) {
                var dstIdx = ((selRect.y + row2) * width + selRect.x) * 4;
                base.set(region.subarray(row2 * selRect.w * 4, (row2 + 1) * selRect.w * 4), dstIdx);
            }
        } else {
            base = new Uint8ClampedArray(src);
            applyAdjustments(base, values);
        }

        if (values.blur > 0) {
            var canvas1 = createCanvas(width, height);
            canvas1.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(base), width, height), 0, 0);
            var canvas2 = createCanvas(width, height);
            var ctx2 = canvas2.getContext('2d');
            ctx2.filter = 'blur(' + values.blur + 'px)';
            ctx2.drawImage(canvas1, 0, 0);
            var blurred = ctx2.getImageData(0, 0, width, height).data;
            if (selection) {
                var out = new Uint8ClampedArray(src);
                var rect = clampRectToDoc(selection, width, height);
                for (var row3 = 0; row3 < rect.h; row3++) {
                    var idx3 = ((rect.y + row3) * width + rect.x) * 4;
                    out.set(blurred.subarray(idx3, idx3 + rect.w * 4), idx3);
                }
                base = out;
            } else {
                base = new Uint8ClampedArray(blurred);
            }
        }
        return new ImageData(base, width, height);
    }

    // ---- Presentational components --------------------------------------

    function Icon(props) {
        return (
            <svg
                className="icon"
                width={props.size || 18}
                height={props.size || 18}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={props.strokeWidth || 1.7}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                {ICONS[props.name] || ICONS.rect}
            </svg>
        );
    }

    var LayerThumb = React.memo(function LayerThumb(props) {
        var ref = useRef(null);
        useEffect(function () {
            var cv = ref.current;
            if (!cv) {
                return;
            }
            var ctx = cv.getContext('2d');
            ctx.clearRect(0, 0, cv.width, cv.height);
            var scale = Math.min(cv.width / props.docWidth, cv.height / props.docHeight);
            var w = props.docWidth * scale;
            var h = props.docHeight * scale;
            var x = (cv.width - w) / 2;
            var y = (cv.height - h) / 2;
            ctx.drawImage(props.layer.canvas, x, y, w, h);
        });
        return <canvas className="layer-thumb" ref={ref} width={52} height={40} />;
    });

    function RangeControl(props) {
        var min = props.min;
        var max = props.max;
        var value = props.value;
        return (
            <div className="opt-group">
                <span className="opt-label">{props.label}</span>
                <input
                    type="range"
                    min={min}
                    max={max}
                    step="1"
                    value={value}
                    style={{ width: props.width || 110 }}
                    onChange={function (e) { props.onChange(Number(e.target.value)); }}
                />
                <input
                    className="num-input"
                    type="number"
                    min={min}
                    max={max}
                    value={value}
                    onChange={function (e) {
                        var raw = e.target.value;
                        if (raw === '') {
                            return;
                        }
                        var n = Number(raw);
                        if (Number.isFinite(n)) {
                            props.onChange(clamp(Math.round(n), min, max));
                        }
                    }}
                />
                {props.unit ? <span className="unit">{props.unit}</span> : null}
            </div>
        );
    }

    function MenuBar(props) {
        var openState = useState(null);
        var open = openState[0];
        var setOpen = openState[1];
        var barRef = useRef(null);

        useEffect(function () {
            if (!open) {
                return undefined;
            }
            function onDown(e) {
                if (barRef.current && !barRef.current.contains(e.target)) {
                    setOpen(null);
                }
            }
            document.addEventListener('mousedown', onDown);
            return function () { document.removeEventListener('mousedown', onDown); };
        }, [open]);

        return (
            <div className="menubar" ref={barRef}>
                {props.menus.map(function (menu) {
                    var isOpen = open === menu.label;
                    return (
                        <div className="menu" key={menu.label}>
                            <button
                                className={'menu-title' + (isOpen ? ' open' : '')}
                                onClick={function () { setOpen(isOpen ? null : menu.label); }}
                                onMouseEnter={function () { if (open) { setOpen(menu.label); } }}
                            >
                                {menu.label}
                            </button>
                            {isOpen ? (
                                <div className="menu-dropdown">
                                    {menu.items.map(function (item, index) {
                                        if (item.divider) {
                                            return <div className="menu-divider" key={'div' + index} />;
                                        }
                                        return (
                                            <button
                                                key={item.label}
                                                className="menu-item"
                                                disabled={!!item.disabled}
                                                onClick={function () { setOpen(null); item.action(); }}
                                            >
                                                <span>{item.label}</span>
                                                {item.shortcut ? <span className="menu-shortcut">{item.shortcut}</span> : null}
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : null}
                        </div>
                    );
                })}
            </div>
        );
    }

    function Modal(props) {
        var onCloseRef = useRef(props.onClose);
        onCloseRef.current = props.onClose;
        useEffect(function () {
            function onKey(e) {
                if (e.key === 'Escape') {
                    e.stopPropagation();
                    if (onCloseRef.current) {
                        onCloseRef.current();
                    }
                }
            }
            window.addEventListener('keydown', onKey);
            return function () { window.removeEventListener('keydown', onKey); };
        }, []);

        return ReactDOM.createPortal(
            <div
                className="modal-backdrop"
                onMouseDown={function (e) {
                    if (e.target === e.currentTarget && props.onClose) {
                        props.onClose();
                    }
                }}
            >
                <div
                    className={'modal' + (props.wide ? ' wide' : '') + (props.className ? ' ' + props.className : '')}
                    role="dialog"
                    aria-modal="true"
                    aria-label={props.title}
                >
                    <div className="modal-header">
                        <h2 className="modal-title">{props.title}</h2>
                        <button className="modal-close" onClick={props.onClose} title="Close (Esc)" type="button">
                            <Icon name="close" size={16} />
                        </button>
                    </div>
                    <div className="modal-body">{props.children}</div>
                    {props.footer ? <div className="modal-footer">{props.footer}</div> : null}
                </div>
            </div>,
            document.body
        );
    }

    function NewDocModal(props) {
        var defaults = props.defaults;
        var nameState = useState('Untitled');
        var name = nameState[0];
        var setName = nameState[1];
        var widthState = useState(String(defaults.width || 1000));
        var width = widthState[0];
        var setWidth = widthState[1];
        var heightState = useState(String(defaults.height || 700));
        var height = heightState[0];
        var setHeight = heightState[1];
        var bgState = useState('white');
        var background = bgState[0];
        var setBackground = bgState[1];
        var errorState = useState('');
        var error = errorState[0];
        var setError = errorState[1];

        function applyPreset(w, h) {
            setWidth(String(w));
            setHeight(String(h));
            setError('');
        }

        function submit(e) {
            if (e) {
                e.preventDefault();
            }
            var w = Number(width);
            var h = Number(height);
            if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1) {
                setError('Width and height must be whole numbers.');
                return;
            }
            if (w > NengPure.MAX_DIMENSION || h > NengPure.MAX_DIMENSION) {
                setError('Maximum document size is ' + NengPure.MAX_DIMENSION + ' × ' + NengPure.MAX_DIMENSION + ' px.');
                return;
            }
            var bg = background === 'white' ? '#ffffff' : background === 'secondary' ? defaults.secondary : 'transparent';
            props.onCreate({ name: name.trim() || 'Untitled', width: w, height: h, background: bg });
        }

        return (
            <Modal
                title="New Document"
                onClose={props.onCancel}
                footer={
                    <React.Fragment>
                        <button type="button" className="btn ghost" onClick={props.onCancel}>Cancel</button>
                        <button type="submit" form="new-doc-form" className="btn primary">Create Document</button>
                    </React.Fragment>
                }
            >
                <form id="new-doc-form" onSubmit={submit}>
                    <div className="form-row">
                        <label className="form-label" htmlFor="new-doc-name">Name</label>
                        <input
                            id="new-doc-name"
                            className="text-input"
                            value={name}
                            autoFocus
                            maxLength={80}
                            onChange={function (e) { setName(e.target.value); }}
                        />
                    </div>
                    <div className="form-grid">
                        <div className="form-row">
                            <label className="form-label" htmlFor="new-doc-width">Width (px)</label>
                            <input
                                id="new-doc-width"
                                className="text-input"
                                type="number"
                                min="1"
                                max={NengPure.MAX_DIMENSION}
                                value={width}
                                onChange={function (e) { setWidth(e.target.value); setError(''); }}
                            />
                        </div>
                        <div className="form-row">
                            <label className="form-label" htmlFor="new-doc-height">Height (px)</label>
                            <input
                                id="new-doc-height"
                                className="text-input"
                                type="number"
                                min="1"
                                max={NengPure.MAX_DIMENSION}
                                value={height}
                                onChange={function (e) { setHeight(e.target.value); setError(''); }}
                            />
                        </div>
                    </div>
                    <div className="form-row">
                        <span className="form-label">Presets</span>
                        <div className="preset-row">
                            <button type="button" className="preset-btn" onClick={function () { applyPreset(1000, 700); }}>1000 × 700</button>
                            <button type="button" className="preset-btn" onClick={function () { applyPreset(1280, 720); }}>HD 1280 × 720</button>
                            <button type="button" className="preset-btn" onClick={function () { applyPreset(1920, 1080); }}>Full HD 1920 × 1080</button>
                            <button type="button" className="preset-btn" onClick={function () { applyPreset(1080, 1080); }}>Square 1080</button>
                            <button type="button" className="preset-btn" onClick={function () { applyPreset(800, 600); }}>800 × 600</button>
                        </div>
                    </div>
                    <div className="form-row">
                        <span className="form-label">Background</span>
                        <div className="radio-row">
                            <label className="radio-option">
                                <input type="radio" name="new-doc-bg" checked={background === 'white'} onChange={function () { setBackground('white'); }} />
                                <span className="bg-choice" style={{ background: '#ffffff' }} />
                                White
                            </label>
                            <label className="radio-option">
                                <input type="radio" name="new-doc-bg" checked={background === 'transparent'} onChange={function () { setBackground('transparent'); }} />
                                <span className="bg-choice" style={{ background: 'checker' }} />
                                Transparent
                            </label>
                            <label className="radio-option">
                                <input type="radio" name="new-doc-bg" checked={background === 'secondary'} onChange={function () { setBackground('secondary'); }} />
                                <span className="bg-choice" style={{ background: defaults.secondary }} />
                                Background color
                            </label>
                        </div>
                    </div>
                    {error ? <div className="error-text">{error}</div> : null}
                </form>
            </Modal>
        );
    }

    function SaveModal(props) {
        var nameState = useState(props.defaultName || 'Untitled');
        var name = nameState[0];
        var setName = nameState[1];
        var busyState = useState(false);
        var busy = busyState[0];
        var setBusy = busyState[1];
        var errorState = useState('');
        var error = errorState[0];
        var setError = errorState[1];

        async function submit(e) {
            if (e) {
                e.preventDefault();
            }
            var trimmed = name.trim();
            if (!trimmed) {
                setError('Please enter a project name.');
                return;
            }
            setBusy(true);
            setError('');
            var ok = await props.onSave(trimmed);
            if (!ok) {
                setBusy(false);
                setError('Could not save the project. Please try again.');
            }
        }

        return (
            <Modal
                title="Save Project"
                onClose={props.onCancel}
                footer={
                    <React.Fragment>
                        <button type="button" className="btn ghost" onClick={props.onCancel} disabled={busy}>Cancel</button>
                        <button type="submit" form="save-project-form" className="btn primary" disabled={busy}>
                            {busy ? 'Saving…' : 'Save Project'}
                        </button>
                    </React.Fragment>
                }
            >
                <p className="modal-hint">
                    Projects are stored on the Neng Photos server, including every layer, the layer order, text layers, opacity and blend modes.
                </p>
                <form id="save-project-form" onSubmit={submit}>
                    <div className="form-row">
                        <label className="form-label" htmlFor="save-project-name">Project name</label>
                        <input
                            id="save-project-name"
                            className="text-input"
                            value={name}
                            autoFocus
                            maxLength={80}
                            onChange={function (e) { setName(e.target.value); setError(''); }}
                        />
                    </div>
                    {error ? <div className="error-text">{error}</div> : null}
                </form>
            </Modal>
        );
    }

    function formatProjectDate(iso) {
        var date = new Date(iso);
        if (isNaN(date.getTime())) {
            return '';
        }
        return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    }

    function OpenProjectModal(props) {
        var listState = useState([]);
        var projects = listState[0];
        var setProjects = listState[1];
        var loadingState = useState(true);
        var loading = loadingState[0];
        var setLoading = loadingState[1];
        var errorState = useState('');
        var error = errorState[0];
        var setError = errorState[1];
        var busyState = useState(null);
        var busyId = busyState[0];
        var setBusyId = busyState[1];

        async function refresh() {
            setLoading(true);
            setError('');
            try {
                var res = await fetch('/api/projects');
                var data = await res.json();
                if (!res.ok) {
                    throw new Error(data.error || 'Failed to load projects');
                }
                setProjects(data.projects || []);
            } catch (err) {
                setError(err.message || 'Failed to load projects.');
            } finally {
                setLoading(false);
            }
        }

        useEffect(function () {
            refresh();
        }, []);

        async function handleLoad(id) {
            setBusyId(id);
            await props.onLoad(id);
            setBusyId(null);
        }

        async function handleDelete(id) {
            setBusyId(id);
            var ok = await props.onDelete(id);
            setBusyId(null);
            if (ok) {
                refresh();
            }
        }

        return (
            <Modal title="Open Project" onClose={props.onCancel} wide
                footer={
                    <React.Fragment>
                        <span className="left">Saved on this server</span>
                        <button type="button" className="btn" onClick={refresh} disabled={loading}>Refresh</button>
                        <button type="button" className="btn ghost" onClick={props.onCancel}>Close</button>
                    </React.Fragment>
                }
            >
                {loading ? <div className="empty-note">Loading projects…</div> : null}
                {!loading && error ? <div className="empty-note">{error}</div> : null}
                {!loading && !error && projects.length === 0 ? (
                    <div className="empty-note">
                        <strong>No saved projects yet</strong>
                        Use File → Save Project (Ctrl+S) to keep your layered document for later.
                    </div>
                ) : null}
                {!loading && !error && projects.length > 0 ? (
                    <div className="project-list">
                        {projects.map(function (project) {
                            var busy = busyId === project.id;
                            return (
                                <div className="project-card" key={project.id}>
                                    {project.thumbnail ? (
                                        <img className="project-thumb" src={project.thumbnail} alt="" />
                                    ) : (
                                        <div className="project-thumb" />
                                    )}
                                    <div className="project-info">
                                        <span className="project-name">{project.name}</span>
                                        <span className="project-meta">
                                            {project.width} × {project.height} px · {project.layerCount} {project.layerCount === 1 ? 'layer' : 'layers'}
                                        </span>
                                        <span className="project-meta">Updated {formatProjectDate(project.updatedAt)}</span>
                                    </div>
                                    <div className="project-actions">
                                        <button type="button" className="btn small primary" disabled={busyId !== null} onClick={function () { handleLoad(project.id); }}>
                                            {busy ? '…' : 'Open'}
                                        </button>
                                        <button type="button" className="icon-btn" title="Delete project" disabled={busyId !== null} onClick={function () { handleDelete(project.id); }}>
                                            <Icon name="trash" size={15} />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : null}
            </Modal>
        );
    }

    function ResizeModal(props) {
        var startW = props.currentWidth;
        var startH = props.currentHeight;
        var aspect = startW / startH;
        var widthState = useState(String(startW));
        var width = widthState[0];
        var setWidth = widthState[1];
        var heightState = useState(String(startH));
        var height = heightState[0];
        var setHeight = heightState[1];
        var lockState = useState(true);
        var lock = lockState[0];
        var setLock = lockState[1];
        var errorState = useState('');
        var error = errorState[0];
        var setError = errorState[1];

        function changeWidth(raw) {
            setWidth(raw);
            setError('');
            if (lock) {
                var n = Number(raw);
                if (raw !== '' && Number.isFinite(n) && n > 0) {
                    setHeight(String(Math.max(1, Math.round(n / aspect))));
                }
            }
        }

        function changeHeight(raw) {
            setHeight(raw);
            setError('');
            if (lock) {
                var n = Number(raw);
                if (raw !== '' && Number.isFinite(n) && n > 0) {
                    setWidth(String(Math.max(1, Math.round(n * aspect))));
                }
            }
        }

        function submit(e) {
            if (e) {
                e.preventDefault();
            }
            var w = Number(width);
            var h = Number(height);
            if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1) {
                setError('Width and height must be whole numbers.');
                return;
            }
            if (w > NengPure.MAX_DIMENSION || h > NengPure.MAX_DIMENSION) {
                setError('Maximum image size is ' + NengPure.MAX_DIMENSION + ' × ' + NengPure.MAX_DIMENSION + ' px.');
                return;
            }
            props.onApply(w, h);
        }

        return (
            <Modal title="Image Size"
                onClose={props.onCancel}
                footer={
                    <React.Fragment>
                        <button type="button" className="btn ghost" onClick={props.onCancel}>Cancel</button>
                        <button type="submit" form="resize-form" className="btn primary">Resize Image</button>
                    </React.Fragment>
                }
            >
                <p className="modal-hint">Scales every layer and the document. Image quality may soften when enlarging. Undo with Ctrl+Z if needed.</p>
                <form id="resize-form" onSubmit={submit}>
                    <div className="form-grid">
                        <div className="form-row">
                            <label className="form-label" htmlFor="resize-width">Width (px)</label>
                            <input id="resize-width" className="text-input" type="number" min="1" max={NengPure.MAX_DIMENSION} value={width} onChange={function (e) { changeWidth(e.target.value); }} />
                        </div>
                        <div className="form-row">
                            <label className="form-label" htmlFor="resize-height">Height (px)</label>
                            <input id="resize-height" className="text-input" type="number" min="1" max={NengPure.MAX_DIMENSION} value={height} onChange={function (e) { changeHeight(e.target.value); }} />
                        </div>
                    </div>
                    <label className="check-label" style={{ marginTop: '12px' }}>
                        <input type="checkbox" checked={lock} onChange={function (e) { setLock(e.target.checked); }} />
                        Constrain proportions
                    </label>
                    {error ? <div className="error-text">{error}</div> : null}
                </form>
            </Modal>
        );
    }

    function AdjustModal(props) {
        var values = props.values;
        var rows = [
            { key: 'brightness', label: 'Brightness', min: -100, max: 100 },
            { key: 'contrast', label: 'Contrast', min: -100, max: 100 },
            { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
            { key: 'hue', label: 'Hue', min: -180, max: 180 },
            { key: 'blur', label: 'Blur', min: 0, max: 20 }
        ];
        function resetAll() {
            props.onChange('brightness', 0);
            props.onChange('contrast', 0);
            props.onChange('saturation', 0);
            props.onChange('hue', 0);
            props.onChange('blur', 0);
        }
        return (
            <Modal
                title="Adjustments"
                onClose={props.onCancel}
                footer={
                    <React.Fragment>
                        <button type="button" className="btn ghost" onClick={resetAll} style={{ marginRight: 'auto' }}>Reset</button>
                        <button type="button" className="btn ghost" onClick={props.onCancel}>Cancel</button>
                        <button type="button" className="btn primary" onClick={props.onApply}>Apply</button>
                    </React.Fragment>
                }
            >
                <p className="modal-hint">
                    Preview adjustments live on the active layer{props.hasSelection ? ' (only inside the current selection)' : ''}. Click Apply to commit them to the layer.
                </p>
                <div className="adjust-grid">
                    <div className="adjust-section-title">Light &amp; Color</div>
                    {rows.slice(0, 4).map(function (row) {
                        return (
                            <div className="adjust-row" key={row.key}>
                                <label htmlFor={'adjust-' + row.key}>{row.label}</label>
                                <input
                                    id={'adjust-' + row.key}
                                    type="range"
                                    min={row.min}
                                    max={row.max}
                                    step="1"
                                    value={values[row.key]}
                                    onChange={function (e) { props.onChange(row.key, Number(e.target.value)); }}
                                />
                                <span className="value">{values[row.key] > 0 && row.key !== 'blur' ? '+' : ''}{values[row.key]}</span>
                            </div>
                        );
                    })}
                    <div className="adjust-section-title">Focus</div>
                    {rows.slice(4).map(function (row) {
                        return (
                            <div className="adjust-row" key={row.key}>
                                <label htmlFor={'adjust-' + row.key}>{row.label}</label>
                                <input
                                    id={'adjust-' + row.key}
                                    type="range"
                                    min={row.min}
                                    max={row.max}
                                    step="1"
                                    value={values[row.key]}
                                    onChange={function (e) { props.onChange(row.key, Number(e.target.value)); }}
                                />
                                <span className="value">{values[row.key]} px</span>
                            </div>
                        );
                    })}
                </div>
            </Modal>
        );
    }

    function ShortcutsModal(props) {
        var groups = [
            {
                title: 'Tools',
                items: [
                    ['Move', 'V'],
                    ['Marquee', 'M'],
                    ['Brush / Eraser', 'B / E'],
                    ['Bucket / Gradient', 'G / R'],
                    ['Eyedropper', 'I'],
                    ['Rectangle / Ellipse / Line', 'U / O / L'],
                    ['Text / Crop', 'T / C'],
                    ['Hand / Zoom', 'H / Z'],
                    ['Temporary Hand', 'Space + drag'],
                    ['Brush size', '[ / ]'],
                    ['Swap / reset colors', 'X / D']
                ]
            },
            {
                title: 'Edit & Layers',
                items: [
                    ['Undo / Redo', 'Ctrl+Z / Ctrl+Shift+Z'],
                    ['New layer', 'Ctrl+Shift+N'],
                    ['Duplicate layer', 'Ctrl+J'],
                    ['Merge down', 'Ctrl+E'],
                    ['Fill with primary color', 'Alt+Backspace'],
                    ['Clear selection / layer', 'Delete'],
                    ['Nudge active layer', 'Arrow keys'],
                    ['Nudge by 10px', 'Shift + Arrows']
                ]
            },
            {
                title: 'Image & Selection',
                items: [
                    ['Adjustments', 'Ctrl+U'],
                    ['Invert colors', 'Ctrl+I'],
                    ['Select all / Deselect', 'Ctrl+A / Ctrl+D'],
                    ['Apply crop', 'Enter'],
                    ['Cancel crop or gesture', 'Esc']
                ]
            },
            {
                title: 'File & View',
                items: [
                    ['New document', 'Ctrl+N'],
                    ['Open image', 'Ctrl+O'],
                    ['Save project', 'Ctrl+S'],
                    ['Save project as', 'Ctrl+Shift+S'],
                    ['Zoom in / out', 'Ctrl+= / Ctrl+-'],
                    ['Fit on screen', 'Ctrl+0'],
                    ['Actual pixels', 'Ctrl+1'],
                    ['Keyboard shortcuts', '?']
                ]
            }
        ];
        return (
            <Modal title="Keyboard Shortcuts" onClose={props.onClose} wide
                footer={<button type="button" className="btn primary" onClick={props.onClose}>Got it</button>}
            >
                <p className="modal-hint">
                    Neng Photos is a compact, browser-based image editor: layered compositing, selections, brush/eraser,
                    paint bucket, gradients, shapes, text, crop, adjustments, transforms, project saving and PNG/JPEG export.
                </p>
                <div className="shortcuts-grid">
                    {groups.map(function (group) {
                        return (
                            <div className="shortcut-group" key={group.title}>
                                <h4>{group.title}</h4>
                                {group.items.map(function (item) {
                                    return (
                                        <div className="shortcut-row" key={item[0]}>
                                            <span>{item[0]}</span>
                                            <span className="kbd">{item[1]}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        );
                    })}
                </div>
            </Modal>
        );
    }

    function ToastList(props) {
        if (!props.toasts.length) {
            return null;
        }
        return (
            <div className="toasts" aria-live="polite">
                {props.toasts.map(function (toast) {
                    return (
                        <div className={'toast ' + (toast.kind || 'info')} key={toast.id}>
                            {toast.message}
                        </div>
                    );
                })}
            </div>
        );
    }

    // ---- Exports ---------------------------------------------------------

    window.NengCore = {
        MAX_HISTORY: MAX_HISTORY,
        MAX_IMAGE_DIM: MAX_IMAGE_DIM,
        ZOOM_MIN: ZOOM_MIN,
        ZOOM_MAX: ZOOM_MAX,
        FONT_FAMILIES: FONT_FAMILIES,
        TOOLS: TOOLS,
        TOOL_GROUPS: TOOL_GROUPS,
        TOOL_BY_ID: TOOL_BY_ID,
        TOOL_SHORTCUTS: TOOL_SHORTCUTS,
        DEFAULT_SETTINGS: DEFAULT_SETTINGS,
        BLEND_MODES: NengPure.BLEND_MODES,
        clamp: clamp,
        hexToRgb: hexToRgb,
        rgbToHex: rgbToHex,
        normalizeRect: NengPure.normalizeRect,
        clampRectToDoc: clampRectToDoc,
        floodFill: NengPure.floodFill,
        invertPixels: NengPure.invertPixels,
        grayscalePixels: NengPure.grayscalePixels,
        sepiaPixels: NengPure.sepiaPixels,
        makeId: makeId,
        createCanvas: createCanvas,
        createLayerObject: createLayerObject,
        createDocument: createDocument,
        touchLayer: touchLayer,
        stripExtension: stripExtension,
        blendLabel: blendLabel,
        measureTextBounds: measureTextBounds,
        rasterizeTextLayer: rasterizeTextLayer,
        contentBounds: contentBounds,
        drawDab: drawDab,
        strokeDabs: strokeDabs,
        drawShape: drawShape,
        drawGradientFill: drawGradientFill,
        loadImageFile: loadImageFile,
        drawDataUrlToLayer: drawDataUrlToLayer,
        buildAdjustedImage: buildAdjustedImage,
        Icon: Icon,
        LayerThumb: LayerThumb,
        RangeControl: RangeControl,
        MenuBar: MenuBar,
        Modal: Modal,
        NewDocModal: NewDocModal,
        SaveModal: SaveModal,
        OpenProjectModal: OpenProjectModal,
        ResizeModal: ResizeModal,
        AdjustModal: AdjustModal,
        ShortcutsModal: ShortcutsModal,
        ToastList: ToastList
    };
})();
