/* global React, ReactDOM, NengPure, NengCore */
/*
 * Neng Photos — main application.
 * A compact Photoshop-style image editor: layers with blend modes and
 * opacity, painting tools, selections, shapes, text, crop, gradients,
 * adjustments, transforms, undo/redo, project saving and image export.
 */
(function () {
    'use strict';

    var React = window.React;
    var ReactDOM = window.ReactDOM;
    var NengCore = window.NengCore;

    var useState = React.useState;
    var useEffect = React.useEffect;
    var useLayoutEffect = React.useLayoutEffect;
    var useRef = React.useRef;

    var MAX_HISTORY = NengCore.MAX_HISTORY;
    var MAX_IMAGE_DIM = NengCore.MAX_IMAGE_DIM;
    var ZOOM_MIN = NengCore.ZOOM_MIN;
    var ZOOM_MAX = NengCore.ZOOM_MAX;
    var FONT_FAMILIES = NengCore.FONT_FAMILIES;
    var TOOLS = NengCore.TOOLS;
    var TOOL_GROUPS = NengCore.TOOL_GROUPS;
    var TOOL_BY_ID = NengCore.TOOL_BY_ID;
    var TOOL_SHORTCUTS = NengCore.TOOL_SHORTCUTS;
    var DEFAULT_SETTINGS = NengCore.DEFAULT_SETTINGS;
    var BLEND_MODES = NengCore.BLEND_MODES;
    var clamp = NengCore.clamp;
    var hexToRgb = NengCore.hexToRgb;
    var rgbToHex = NengCore.rgbToHex;
    var normalizeRect = NengCore.normalizeRect;
    var clampRectToDoc = NengCore.clampRectToDoc;
    var floodFill = NengCore.floodFill;
    var invertPixels = NengCore.invertPixels;
    var grayscalePixels = NengCore.grayscalePixels;
    var sepiaPixels = NengCore.sepiaPixels;
    var createCanvas = NengCore.createCanvas;
    var createLayerObject = NengCore.createLayerObject;
    var createDocument = NengCore.createDocument;
    var touchLayer = NengCore.touchLayer;
    var stripExtension = NengCore.stripExtension;
    var blendLabel = NengCore.blendLabel;
    var measureTextBounds = NengCore.measureTextBounds;
    var rasterizeTextLayer = NengCore.rasterizeTextLayer;
    var contentBounds = NengCore.contentBounds;
    var drawDab = NengCore.drawDab;
    var strokeDabs = NengCore.strokeDabs;
    var drawShape = NengCore.drawShape;
    var drawGradientFill = NengCore.drawGradientFill;
    var loadImageFile = NengCore.loadImageFile;
    var drawDataUrlToLayer = NengCore.drawDataUrlToLayer;
    var buildAdjustedImage = NengCore.buildAdjustedImage;

    var Icon = NengCore.Icon;
    var LayerThumb = NengCore.LayerThumb;
    var RangeControl = NengCore.RangeControl;
    var MenuBar = NengCore.MenuBar;
    var NewDocModal = NengCore.NewDocModal;
    var SaveModal = NengCore.SaveModal;
    var OpenProjectModal = NengCore.OpenProjectModal;
    var ResizeModal = NengCore.ResizeModal;
    var AdjustModal = NengCore.AdjustModal;
    var ShortcutsModal = NengCore.ShortcutsModal;
    var ToastList = NengCore.ToastList;

    var ADJUST_KEYS = ['brightness', 'contrast', 'saturation', 'hue', 'blur'];

    function App() {
        // ---- Document & history refs ------------------------------------

        var docRef = useRef(null);
        if (!docRef.current) {
            docRef.current = createDocument({ name: 'Untitled', width: 1000, height: 700, background: '#ffffff' });
        }
        var historyRef = useRef({ entries: [], index: -1 });

        // ---- UI state ---------------------------------------------------

        var settingsState = useState(DEFAULT_SETTINGS);
        var settings = settingsState[0];
        var setSettings = settingsState[1];
        var settingsRef = useRef(settings);

        var revisionState = useState(0);
        var revision = revisionState[0];
        var setRevision = revisionState[1];

        var viewState = useState({ zoom: 1, panX: 0, panY: 0 });
        var view = viewState[0];
        var setView = viewState[1];
        var viewRef = useRef(view);

        var selectionState = useState(null);
        var selection = selectionState[0];
        var setSelection = selectionState[1];
        var selectionRef = useRef(null);

        var cropState = useState(null);
        var cropRect = cropState[0];
        var setCropRect = cropState[1];
        var cropRectRef = useRef(null);

        var modalState = useState(null);
        var modal = modalState[0];
        var setModal = modalState[1];
        var modalRef = useRef(null);
        modalRef.current = modal;

        var toastsState = useState([]);
        var toasts = toastsState[0];
        var setToasts = toastsState[1];

        var adjustValuesState = useState({ brightness: 0, contrast: 0, saturation: 0, hue: 0, blur: 0 });
        var adjustValues = adjustValuesState[0];
        var setAdjustValues = adjustValuesState[1];

        var renamingState = useState(null);
        var renaming = renamingState[0];
        var setRenaming = renamingState[1];
        var renameCancelRef = useRef(false);

        var cursorState = useState('default');
        var cursorMode = cursorState[0];
        var setCursorMode = cursorState[1];

        var textFocusState = useState(0);
        var textFocusTick = textFocusState[0];
        var setTextFocusTick = textFocusState[1];

        // ---- Element refs -----------------------------------------------

        var compositeCanvasRef = useRef(null);
        var overlayCanvasRef = useRef(null);
        var viewportRef = useRef(null);
        var coordsRef = useRef(null);
        var textInputRef = useRef(null);
        var primaryInputRef = useRef(null);
        var secondaryInputRef = useRef(null);
        var openFileInputRef = useRef(null);
        var placeFileInputRef = useRef(null);

        // ---- Interaction refs -------------------------------------------

        var adjustRef = useRef(null);
        var gestureRef = useRef(null);
        var previewRectRef = useRef(null);
        var pointerRef = useRef({ x: 0, y: 0, inside: false });
        var spaceRef = useRef(false);
        var antsRef = useRef(0);
        var textSessionRef = useRef(null);
        var opacityGestureRef = useRef(null);
        var rafRef = useRef(0);
        var overlayRafRef = useRef(0);
        var toastCounterRef = useRef(0);
        var actionsRef = useRef({});

        // ---- Small utilities ---------------------------------------------

        function bump() {
            setRevision(function (r) { return r + 1; });
        }

        function toast(message, kind) {
            toastCounterRef.current += 1;
            var id = toastCounterRef.current;
            setToasts(function (prev) { return prev.concat([{ id: id, message: message, kind: kind || 'info' }]); });
            setTimeout(function () {
                setToasts(function (prev) { return prev.filter(function (t) { return t.id !== id; }); });
            }, 3600);
        }

        function updateSetting(key, value) {
            var next = Object.assign({}, settingsRef.current);
            next[key] = value;
            settingsRef.current = next;
            setSettings(next);
            requestOverlay();
        }

        function setTool(tool) {
            if (!TOOL_BY_ID[tool] || settingsRef.current.tool === tool) {
                return;
            }
            if (document.activeElement && document.activeElement.blur) {
                document.activeElement.blur();
            }
            textSessionRef.current = null;
            updateSetting('tool', tool);
            refreshCursor();
        }

        function swapColors() {
            var cur = settingsRef.current;
            var next = Object.assign({}, cur, { primary: cur.secondary, secondary: cur.primary });
            settingsRef.current = next;
            setSettings(next);
            requestOverlay();
        }

        function resetColors() {
            var next = Object.assign({}, settingsRef.current, { primary: '#000000', secondary: '#ffffff' });
            settingsRef.current = next;
            setSettings(next);
            requestOverlay();
        }

        function adjustBrushSize(direction) {
            var cur = settingsRef.current;
            var key = cur.tool === 'eraser' ? 'eraserSize' : 'brushSize';
            var size = cur[key];
            var step = Math.max(1, Math.round(size * 0.12));
            updateSetting(key, clamp(size + direction * step, 1, 500));
        }

        function blendLabelFor(mode) {
            return blendLabel(mode);
        }

        // ---- Selection helpers ------------------------------------------

        function setSelectionBoth(rect) {
            selectionRef.current = rect;
            setSelection(rect);
        }

        function setCropBoth(rect) {
            cropRectRef.current = rect;
            setCropRect(rect);
        }

        function selectAll() {
            var doc = docRef.current;
            setSelectionBoth({ x: 0, y: 0, w: doc.width, h: doc.height });
            requestOverlay();
            bump();
        }

        function clearSelectionAction() {
            if (!selectionRef.current) {
                return;
            }
            setSelectionBoth(null);
            requestOverlay();
            bump();
        }

        // ---- Layer helpers ----------------------------------------------

        function getActiveLayer() {
            var doc = docRef.current;
            if (!doc) {
                return null;
            }
            for (var i = 0; i < doc.layers.length; i++) {
                if (doc.layers[i].id === doc.activeLayerId) {
                    return doc.layers[i];
                }
            }
            return null;
        }

        function activeLayerIndex() {
            var doc = docRef.current;
            for (var i = 0; i < doc.layers.length; i++) {
                if (doc.layers[i].id === doc.activeLayerId) {
                    return i;
                }
            }
            return -1;
        }

        function insertLayerAboveActive(layer, doc) {
            var idx = -1;
            for (var i = 0; i < doc.layers.length; i++) {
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
        }

        function selectLayer(id) {
            var doc = docRef.current;
            if (doc.activeLayerId === id) {
                return;
            }
            textSessionRef.current = null;
            doc.activeLayerId = id;
            bump();
            requestOverlay();
        }

        function addLayer() {
            var doc = docRef.current;
            doc.layerCounter = (doc.layerCounter || 0) + 1;
            var layer = createLayerObject({ name: 'Layer ' + doc.layerCounter, width: doc.width, height: doc.height });
            insertLayerAboveActive(layer, doc);
            doc.activeLayerId = layer.id;
            pushHistory('New layer');
            bump();
        }

        function duplicateLayer() {
            var doc = docRef.current;
            var active = getActiveLayer();
            if (!active) {
                toast('Select a layer first.');
                return;
            }
            var copy = createLayerObject({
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
                copy.text = Object.assign({}, active.text);
                if (active.text.bounds) {
                    copy.text.bounds = Object.assign({}, active.text.bounds);
                }
            }
            var idx = doc.layers.indexOf(active);
            doc.layers.splice(idx + 1, 0, copy);
            doc.activeLayerId = copy.id;
            pushHistory('Duplicate layer');
            bump();
        }

        function deleteLayer() {
            var doc = docRef.current;
            if (doc.layers.length <= 1) {
                toast('You cannot delete the only layer.');
                return;
            }
            var idx = activeLayerIndex();
            if (idx === -1) {
                return;
            }
            doc.layers.splice(idx, 1);
            var nextIdx = Math.max(0, idx - 1);
            doc.activeLayerId = doc.layers[nextIdx].id;
            textSessionRef.current = null;
            pushHistory('Delete layer');
            requestRender();
            bump();
        }

        function moveLayer(direction) {
            var doc = docRef.current;
            var idx = activeLayerIndex();
            var target = idx + direction;
            if (idx === -1 || target < 0 || target >= doc.layers.length) {
                return;
            }
            var tmp = doc.layers[target];
            doc.layers[target] = doc.layers[idx];
            doc.layers[idx] = tmp;
            pushHistory(direction > 0 ? 'Bring layer forward' : 'Send layer backward');
            requestRender();
            bump();
        }

        function renameLayer(id, name) {
            var doc = docRef.current;
            var layer = null;
            for (var i = 0; i < doc.layers.length; i++) {
                if (doc.layers[i].id === id) {
                    layer = doc.layers[i];
                    break;
                }
            }
            if (!layer) {
                return;
            }
            var trimmed = String(name || '').trim().slice(0, 80);
            if (!trimmed || trimmed === layer.name) {
                return;
            }
            layer.name = trimmed;
            pushHistory('Rename layer');
            bump();
        }

        function commitRename() {
            if (renameCancelRef.current) {
                renameCancelRef.current = false;
                setRenaming(null);
                return;
            }
            var current = renaming;
            if (!current) {
                return;
            }
            setRenaming(null);
            renameLayer(current.id, current.value);
        }

        function toggleVisibility(id) {
            var doc = docRef.current;
            for (var i = 0; i < doc.layers.length; i++) {
                if (doc.layers[i].id === id) {
                    doc.layers[i].visible = !doc.layers[i].visible;
                    pushHistory(doc.layers[i].visible ? 'Show layer' : 'Hide layer');
                    requestRender();
                    bump();
                    return;
                }
            }
        }

        function handleBlendChange(value) {
            var layer = getActiveLayer();
            if (!layer || layer.blendMode === value) {
                return;
            }
            layer.blendMode = value;
            pushHistory('Blend mode');
            requestRender();
            bump();
        }

        function handleOpacityPointerDown() {
            opacityGestureRef.current = { lastPushAt: 0 };
        }

        function handleOpacityChange(e) {
            var layer = getActiveLayer();
            if (!layer) {
                return;
            }
            var percent = clamp(Number(e.target.value), 0, 100);
            if (Math.abs(layer.opacity - percent / 100) < 0.001) {
                return;
            }
            layer.opacity = percent / 100;
            var now = performance.now();
            var g = opacityGestureRef.current;
            if (g && g.lastPushAt && now - g.lastPushAt < 800) {
                replaceTopHistory('Layer opacity');
            } else {
                pushHistory('Layer opacity');
            }
            if (g) {
                g.lastPushAt = now;
            }
            requestRender();
            bump();
        }

        function handleOpacityPointerUp() {
            opacityGestureRef.current = null;
        }

        function requirePaintableLayer() {
            var layer = getActiveLayer();
            if (!layer) {
                toast('Select a layer first.');
                return null;
            }
            if (!layer.visible) {
                toast('The active layer is hidden. Toggle its visibility to edit it.');
                return null;
            }
            return layer;
        }

        function mergeDown() {
            var doc = docRef.current;
            var idx = activeLayerIndex();
            if (idx <= 0) {
                toast('There is no layer below to merge into.');
                return;
            }
            var upper = doc.layers[idx];
            var lower = doc.layers[idx - 1];
            var merged = createLayerObject({ name: lower.name, width: doc.width, height: doc.height });
            merged.ctx.drawImage(lower.canvas, 0, 0);
            if (upper.visible && upper.opacity > 0) {
                merged.ctx.save();
                merged.ctx.globalAlpha = upper.opacity;
                merged.ctx.globalCompositeOperation = upper.blendMode || 'source-over';
                merged.ctx.drawImage(upper.canvas, 0, 0);
                merged.ctx.restore();
            }
            merged.rev = 1;
            doc.layers.splice(idx - 1, 2, merged);
            doc.activeLayerId = merged.id;
            textSessionRef.current = null;
            pushHistory('Merge down');
            requestRender();
            bump();
        }

        function flattenImage() {
            var doc = docRef.current;
            var merged = createLayerObject({ name: 'Background', width: doc.width, height: doc.height });
            for (var i = 0; i < doc.layers.length; i++) {
                var layer = doc.layers[i];
                if (!layer.visible || layer.opacity <= 0) {
                    continue;
                }
                merged.ctx.save();
                merged.ctx.globalAlpha = layer.opacity;
                merged.ctx.globalCompositeOperation = layer.blendMode || 'source-over';
                merged.ctx.drawImage(layer.canvas, 0, 0);
                merged.ctx.restore();
            }
            merged.rev = 1;
            doc.layers = [merged];
            doc.activeLayerId = merged.id;
            textSessionRef.current = null;
            pushHistory('Flatten image');
            requestRender();
            bump();
        }

        function transformLayer(kind) {
            var doc = docRef.current;
            var layer = getActiveLayer();
            if (!layer) {
                toast('Select a layer to transform.');
                return;
            }
            var bounds = contentBounds(layer);
            if (!bounds) {
                toast('The active layer is empty.');
                return;
            }
            var temp = createCanvas(doc.width, doc.height);
            var tctx = temp.getContext('2d');
            var cx = bounds.x + bounds.w / 2;
            var cy = bounds.y + bounds.h / 2;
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
            var labels = {
                'flip-h': 'Flip horizontal',
                'flip-v': 'Flip vertical',
                'rotate-cw': 'Rotate 90° clockwise',
                'rotate-ccw': 'Rotate 90° counter-clockwise',
                'rotate-180': 'Rotate 180°'
            };
            pushHistory(labels[kind] || 'Transform layer');
            requestRender();
            bump();
        }

        // ---- History ------------------------------------------------------

        function snapshotDoc(prev) {
            var doc = docRef.current;
            var prevById = {};
            if (prev) {
                for (var i = 0; i < prev.layers.length; i++) {
                    prevById[prev.layers[i].id] = prev.layers[i];
                }
            }
            var layers = doc.layers.map(function (layer) {
                var prevLayer = prevById[layer.id];
                var pixels;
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
                    text: layer.text ? Object.assign({}, layer.text, layer.text.bounds ? { bounds: Object.assign({}, layer.text.bounds) } : {}) : null,
                    rev: layer.rev,
                    pixels: pixels
                };
            });
            return {
                width: doc.width,
                height: doc.height,
                activeLayerId: doc.activeLayerId,
                layers: layers
            };
        }

        function pushHistory(label) {
            var h = historyRef.current;
            var prev = h.entries[h.index] || null;
            var snap = snapshotDoc(prev);
            snap.label = label || 'Edit';
            h.entries = h.entries.slice(0, h.index + 1);
            h.entries.push(snap);
            if (h.entries.length > MAX_HISTORY) {
                h.entries.shift();
            }
            h.index = h.entries.length - 1;
        }

        function replaceTopHistory(label) {
            var h = historyRef.current;
            if (h.index < 0) {
                pushHistory(label);
                return;
            }
            var prev = h.entries[h.index - 1] || null;
            var snap = snapshotDoc(prev);
            snap.label = label || 'Edit';
            h.entries[h.index] = snap;
        }

        function resetHistory(label) {
            historyRef.current = { entries: [], index: -1 };
            pushHistory(label || 'New document');
        }

        function restoreSnapshot(snap) {
            var doc = docRef.current;
            doc.width = snap.width;
            doc.height = snap.height;
            doc.activeLayerId = snap.activeLayerId;
            doc.layers = snap.layers.map(function (s) {
                var layer = createLayerObject({
                    id: s.id,
                    name: s.name,
                    width: snap.width,
                    height: snap.height,
                    type: s.type,
                    visible: s.visible,
                    opacity: s.opacity,
                    blendMode: s.blendMode
                });
                var pixels = new Uint8ClampedArray(s.pixels.data);
                layer.ctx.putImageData(new ImageData(pixels, s.pixels.width, s.pixels.height), 0, 0);
                layer.rev = s.rev;
                if (s.text) {
                    layer.text = Object.assign({}, s.text);
                    if (s.text.bounds) {
                        layer.text.bounds = Object.assign({}, s.text.bounds);
                    }
                }
                return layer;
            });
            var activeExists = false;
            for (var i = 0; i < doc.layers.length; i++) {
                if (doc.layers[i].id === doc.activeLayerId) {
                    activeExists = true;
                    break;
                }
            }
            if (!activeExists) {
                doc.activeLayerId = doc.layers.length ? doc.layers[doc.layers.length - 1].id : null;
            }
            gestureRef.current = null;
            previewRectRef.current = null;
            opacityGestureRef.current = null;
            textSessionRef.current = null;
            setCropBoth(null);
            var sel = selectionRef.current;
            if (sel) {
                var clamped = clampRectToDoc(sel, doc.width, doc.height);
                if (clamped.w < 1 || clamped.h < 1) {
                    setSelectionBoth(null);
                } else if (clamped.x !== sel.x || clamped.y !== sel.y || clamped.w !== sel.w || clamped.h !== sel.h) {
                    setSelectionBoth(clamped);
                }
            }
            refreshCursor();
            requestRender();
            bump();
        }

        function undo() {
            var h = historyRef.current;
            if (h.index <= 0) {
                toast('Nothing to undo.');
                return;
            }
            h.index -= 1;
            restoreSnapshot(h.entries[h.index]);
        }

        function redo() {
            var h = historyRef.current;
            if (h.index >= h.entries.length - 1) {
                toast('Nothing to redo.');
                return;
            }
            h.index += 1;
            restoreSnapshot(h.entries[h.index]);
        }

        // ---- Rendering ----------------------------------------------------

        function renderCompositeNow() {
            var doc = docRef.current;
            var cv = compositeCanvasRef.current;
            if (!cv || !doc) {
                return;
            }
            if (cv.width !== doc.width) {
                cv.width = doc.width;
            }
            if (cv.height !== doc.height) {
                cv.height = doc.height;
            }
            var ctx = cv.getContext('2d', { willReadFrequently: true });
            ctx.save();
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'source-over';
            ctx.clearRect(0, 0, cv.width, cv.height);
            for (var i = 0; i < doc.layers.length; i++) {
                var layer = doc.layers[i];
                if (!layer.visible) {
                    continue;
                }
                var alpha = clamp(layer.opacity, 0, 1);
                if (alpha <= 0) {
                    continue;
                }
                ctx.globalAlpha = alpha;
                ctx.globalCompositeOperation = layer.blendMode || 'source-over';
                ctx.drawImage(layer.canvas, 0, 0);
            }
            ctx.restore();
        }

        function drawOverlayNow() {
            var ov = overlayCanvasRef.current;
            var doc = docRef.current;
            if (!ov || !doc) {
                return;
            }
            if (ov.width !== doc.width) {
                ov.width = doc.width;
            }
            if (ov.height !== doc.height) {
                ov.height = doc.height;
            }
            var ctx = ov.getContext('2d');
            if (!ctx) {
                return;
            }
            ctx.clearRect(0, 0, doc.width, doc.height);
            var zoom = viewRef.current.zoom;
            var px = 1 / zoom;
            var s = settingsRef.current;
            var g = gestureRef.current;

            var crop = cropRectRef.current;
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
                var thick = Math.max(1, Math.round(px));
                for (var i = 1; i < 3; i++) {
                    ctx.fillRect(crop.x + crop.w * i / 3, crop.y, thick, crop.h);
                    ctx.fillRect(crop.x, crop.y + crop.h * i / 3, crop.w, thick);
                }
                ctx.restore();
            }

            var sel = previewRectRef.current || selectionRef.current;
            if (sel && sel.w > 0 && sel.h > 0) {
                ctx.save();
                ctx.lineWidth = Math.max(1, px);
                ctx.strokeStyle = 'rgba(0,0,0,0.9)';
                ctx.setLineDash([]);
                ctx.strokeRect(sel.x + px / 2, sel.y + px / 2, Math.max(0, sel.w - px), Math.max(0, sel.h - px));
                ctx.strokeStyle = '#ffffff';
                ctx.setLineDash([4 * px, 4 * px]);
                ctx.lineDashOffset = -antsRef.current * px;
                ctx.strokeRect(sel.x + px / 2, sel.y + px / 2, Math.max(0, sel.w - px), Math.max(0, sel.h - px));
                ctx.restore();
            }

            var pointer = pointerRef.current;
            if (pointer.inside && !spaceRef.current && !(g && g.type === 'pan')) {
                if (s.tool === 'brush' || s.tool === 'eraser') {
                    var size = s.tool === 'eraser' ? s.eraserSize : s.brushSize;
                    var radius = Math.max(0.5, size / 2);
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

        function requestRender() {
            if (rafRef.current) {
                return;
            }
            rafRef.current = requestAnimationFrame(function () {
                rafRef.current = 0;
                renderCompositeNow();
                drawOverlayNow();
            });
        }

        function requestOverlay() {
            if (overlayRafRef.current) {
                return;
            }
            overlayRafRef.current = requestAnimationFrame(function () {
                overlayRafRef.current = 0;
                drawOverlayNow();
            });
        }

        // ---- View (zoom & pan) -------------------------------------------

        function setViewBoth(next) {
            var v = {
                zoom: clamp(next.zoom, ZOOM_MIN, ZOOM_MAX),
                panX: next.panX,
                panY: next.panY
            };
            viewRef.current = v;
            setView(v);
        }

        function fitView() {
            var vp = viewportRef.current;
            var doc = docRef.current;
            if (!vp || !doc) {
                return;
            }
            var vw = vp.clientWidth || 800;
            var vh = vp.clientHeight || 600;
            var pad = 40;
            var z = clamp(Math.min((vw - pad * 2) / doc.width, (vh - pad * 2) / doc.height), ZOOM_MIN, 1);
            setViewBoth({
                zoom: z,
                panX: Math.round((vw - doc.width * z) / 2),
                panY: Math.round((vh - doc.height * z) / 2)
            });
        }

        function zoomAtClient(clientX, clientY, nextZoom) {
            var vp = viewportRef.current;
            if (!vp) {
                return;
            }
            var rect = vp.getBoundingClientRect();
            var cur = viewRef.current;
            var z = clamp(nextZoom, ZOOM_MIN, ZOOM_MAX);
            if (z === cur.zoom) {
                return;
            }
            var rx = clientX - rect.left;
            var ry = clientY - rect.top;
            var docX = (rx - cur.panX) / cur.zoom;
            var docY = (ry - cur.panY) / cur.zoom;
            setViewBoth({ zoom: z, panX: rx - docX * z, panY: ry - docY * z });
        }

        function zoomBy(factor) {
            var vp = viewportRef.current;
            if (!vp) {
                return;
            }
            var rect = vp.getBoundingClientRect();
            zoomAtClient(rect.left + rect.width / 2, rect.top + rect.height / 2, viewRef.current.zoom * factor);
        }

        function zoomIn() {
            zoomBy(1.25);
        }

        function zoomOut() {
            zoomBy(0.8);
        }

        function setZoom100() {
            var vp = viewportRef.current;
            if (!vp) {
                return;
            }
            var rect = vp.getBoundingClientRect();
            zoomAtClient(rect.left + rect.width / 2, rect.top + rect.height / 2, 1);
        }

        // ---- Pointer helpers -----------------------------------------------

        function getDocPoint(e) {
            var ov = overlayCanvasRef.current;
            var doc = docRef.current;
            if (!ov || !doc) {
                return { x: 0, y: 0 };
            }
            var rect = ov.getBoundingClientRect();
            if (!rect.width || !rect.height) {
                return { x: 0, y: 0 };
            }
            return {
                x: (e.clientX - rect.left) * (doc.width / rect.width),
                y: (e.clientY - rect.top) * (doc.height / rect.height)
            };
        }

        function clampPoint(pt) {
            var doc = docRef.current;
            return { x: clamp(pt.x, 0, doc.width), y: clamp(pt.y, 0, doc.height) };
        }

        function insideDoc(pt) {
            var doc = docRef.current;
            return pt.x >= 0 && pt.y >= 0 && pt.x < doc.width && pt.y < doc.height;
        }

        function isOverCanvas(e) {
            var ov = overlayCanvasRef.current;
            if (!ov) {
                return false;
            }
            var rect = ov.getBoundingClientRect();
            return e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
        }

        function computeCursor() {
            var s = settingsRef.current;
            var g = gestureRef.current;
            if (g && g.type === 'pan') {
                return 'grabbing';
            }
            if (spaceRef.current) {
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

        function refreshCursor() {
            setCursorMode(computeCursor());
        }

        // ---- Painting tools -------------------------------------------------

        function startStroke(layer, pt) {
            var s = settingsRef.current;
            var isEraser = s.tool === 'eraser';
            var rgb = hexToRgb(s.primary);
            var params = {
                size: Math.max(1, isEraser ? s.eraserSize : s.brushSize),
                hardness: isEraser ? 1 : clamp(s.brushHardness / 100, 0, 1),
                opacity: clamp((isEraser ? s.eraserOpacity : s.brushOpacity) / 100, 0, 1),
                erase: isEraser,
                hex: s.primary,
                rgb: rgb.r + ',' + rgb.g + ',' + rgb.b,
                clip: selectionRef.current ? Object.assign({}, selectionRef.current) : null
            };
            if (layer.type === 'text') {
                layer.type = 'raster';
                layer.text = null;
            }
            drawDab(layer.ctx, pt.x, pt.y, params);
            gestureRef.current = { type: 'stroke', layer: layer, params: params, last: pt, changed: true };
            requestRender();
        }

        function startMove(layer, pt) {
            var doc = docRef.current;
            gestureRef.current = {
                type: 'move',
                layer: layer,
                start: pt,
                orig: layer.ctx.getImageData(0, 0, doc.width, doc.height),
                dx: 0,
                dy: 0,
                changed: false
            };
        }

        function startPan(e) {
            gestureRef.current = {
                type: 'pan',
                startClientX: e.clientX,
                startClientY: e.clientY,
                startPanX: viewRef.current.panX,
                startPanY: viewRef.current.panY
            };
            try {
                if (overlayCanvasRef.current) {
                    overlayCanvasRef.current.setPointerCapture(e.pointerId);
                }
            } catch (err) {
                // Pointer capture is best-effort.
            }
            refreshCursor();
        }

        function sampleColorAt(pt) {
            if (!insideDoc(pt)) {
                return;
            }
            renderCompositeNow();
            var cv = compositeCanvasRef.current;
            if (!cv) {
                return;
            }
            var ctx = cv.getContext('2d');
            var data = ctx.getImageData(Math.floor(pt.x), Math.floor(pt.y), 1, 1).data;
            var hex = data[3] === 0 ? '#ffffff' : rgbToHex(data[0], data[1], data[2]);
            if (hex !== settingsRef.current.primary) {
                updateSetting('primary', hex);
            }
        }

        function applyBucket(pt) {
            if (!insideDoc(pt)) {
                return;
            }
            var layer = requirePaintableLayer();
            if (!layer) {
                return;
            }
            var doc = docRef.current;
            var x = Math.floor(pt.x);
            var y = Math.floor(pt.y);
            var sel = null;
            if (selectionRef.current) {
                sel = clampRectToDoc(selectionRef.current, doc.width, doc.height);
                if (sel.w <= 0 || sel.h <= 0) {
                    return;
                }
                if (x < sel.x || y < sel.y || x >= sel.x + sel.w || y >= sel.y + sel.h) {
                    toast('Click inside the selection to fill it.');
                    return;
                }
            }
            var image = layer.ctx.getImageData(0, 0, doc.width, doc.height);
            var c = hexToRgb(settingsRef.current.primary);
            var count = floodFill(image.data, doc.width, doc.height, x, y, { r: c.r, g: c.g, b: c.b, a: 255 }, settingsRef.current.bucketTolerance, sel);
            if (count === 0) {
                return;
            }
            layer.ctx.putImageData(image, 0, 0);
            if (layer.type === 'text') {
                layer.type = 'raster';
                layer.text = null;
            }
            touchLayer(layer);
            pushHistory('Paint bucket');
            requestRender();
            bump();
        }

        function updateGestureFromEvent(e) {
            var g = gestureRef.current;
            if (!g) {
                return;
            }
            if (g.type === 'pan') {
                setViewBoth({
                    zoom: viewRef.current.zoom,
                    panX: g.startPanX + (e.clientX - g.startClientX),
                    panY: g.startPanY + (e.clientY - g.startClientY)
                });
                return;
            }
            var pt = getDocPoint(e);
            if (g.type === 'stroke') {
                strokeDabs(g.layer.ctx, g.last, pt, g.params);
                g.last = pt;
                g.changed = true;
                requestRender();
            } else if (g.type === 'move') {
                var doc = docRef.current;
                var dx = Math.round(pt.x - g.start.x);
                var dy = Math.round(pt.y - g.start.y);
                if (dx === g.dx && dy === g.dy) {
                    return;
                }
                g.dx = dx;
                g.dy = dy;
                if (dx !== 0 || dy !== 0) {
                    g.changed = true;
                }
                g.layer.ctx.clearRect(0, 0, doc.width, doc.height);
                g.layer.ctx.putImageData(g.orig, dx, dy);
                requestRender();
            } else if (g.type === 'marquee') {
                var cur = clampPoint(pt);
                var rect = normalizeRect(g.start, cur);
                g.currentRect = rect;
                previewRectRef.current = rect;
                requestOverlay();
            } else if (g.type === 'crop') {
                var curCrop = clampPoint(pt);
                var cropRegion = normalizeRect(g.start, curCrop);
                g.currentRect = cropRegion;
                cropRectRef.current = cropRegion;
                requestOverlay();
            } else if (g.type === 'shape') {
                var s = settingsRef.current;
                g.layer.ctx.putImageData(g.orig, 0, 0);
                var dist = Math.sqrt(Math.pow(pt.x - g.start.x, 2) + Math.pow(pt.y - g.start.y, 2));
                if (dist >= 0.01) {
                    g.changed = true;
                    drawShape(g.layer.ctx, g.shape, g.start, pt, {
                        fill: s.shapeFill,
                        stroke: s.shapeStroke,
                        strokeWidth: Math.max(1, s.shapeStrokeWidth),
                        lineWidth: Math.max(1, s.lineWidth),
                        fillColor: s.primary,
                        strokeColor: g.shape === 'line' ? s.primary : s.secondary,
                        clip: g.clip,
                        constrain: !!e.shiftKey
                    });
                }
                requestRender();
            } else if (g.type === 'gradient') {
                var docGrad = docRef.current;
                var sg = settingsRef.current;
                g.layer.ctx.putImageData(g.orig, 0, 0);
                var ok = drawGradientFill(g.layer.ctx, g.start, pt, {
                    type: sg.gradientType,
                    color1: sg.primary,
                    color2: sg.secondary,
                    toSecondary: sg.gradientToSecondary,
                    width: docGrad.width,
                    height: docGrad.height,
                    clip: g.clip
                });
                g.changed = !!ok;
                requestRender();
            } else if (g.type === 'eyedropper') {
                sampleColorAt(pt);
            }
        }

        function onOverlayPointerDown(e) {
            if (e.button === 1 || spaceRef.current || settingsRef.current.tool === 'hand') {
                e.preventDefault();
                startPan(e);
                return;
            }
            if (e.button !== 0 || gestureRef.current) {
                return;
            }
            var doc = docRef.current;
            var pt = getDocPoint(e);
            var s = settingsRef.current;
            var tool = s.tool;
            pointerRef.current = { x: pt.x, y: pt.y, inside: isOverCanvas(e) };
            try {
                e.currentTarget.setPointerCapture(e.pointerId);
            } catch (err) {
                // Pointer capture is best-effort.
            }

            if (tool === 'brush' || tool === 'eraser') {
                var paintLayer = requirePaintableLayer();
                if (!paintLayer) {
                    return;
                }
                startStroke(paintLayer, pt);
            } else if (tool === 'move') {
                var moveLayerObj = getActiveLayer();
                if (!moveLayerObj) {
                    toast('Select a layer to move.');
                    return;
                }
                startMove(moveLayerObj, pt);
            } else if (tool === 'marquee') {
                var start = clampPoint(pt);
                setSelectionBoth(null);
                previewRectRef.current = { x: start.x, y: start.y, w: 0, h: 0 };
                gestureRef.current = { type: 'marquee', start: start, currentRect: null };
                requestOverlay();
            } else if (tool === 'bucket') {
                applyBucket(pt);
            } else if (tool === 'eyedropper') {
                sampleColorAt(pt);
                gestureRef.current = { type: 'eyedropper' };
            } else if (tool === 'gradient') {
                var gradLayer = requirePaintableLayer();
                if (!gradLayer) {
                    return;
                }
                gestureRef.current = {
                    type: 'gradient',
                    layer: gradLayer,
                    start: pt,
                    orig: gradLayer.ctx.getImageData(0, 0, doc.width, doc.height),
                    changed: false,
                    clip: selectionRef.current ? Object.assign({}, selectionRef.current) : null
                };
            } else if (tool === 'rect' || tool === 'ellipse' || tool === 'line') {
                var shapeLayer = requirePaintableLayer();
                if (!shapeLayer) {
                    return;
                }
                gestureRef.current = {
                    type: 'shape',
                    shape: tool,
                    layer: shapeLayer,
                    start: pt,
                    orig: shapeLayer.ctx.getImageData(0, 0, doc.width, doc.height),
                    changed: false,
                    clip: selectionRef.current ? Object.assign({}, selectionRef.current) : null
                };
            } else if (tool === 'text') {
                var hit = findTextLayerAt(pt);
                if (hit) {
                    doc.activeLayerId = hit.id;
                    bump();
                    setTextFocusTick(function (v) { return v + 1; });
                } else {
                    createTextLayerAt(pt);
                }
            } else if (tool === 'crop') {
                var cropStart = clampPoint(pt);
                setCropBoth(null);
                gestureRef.current = { type: 'crop', start: cropStart, currentRect: null };
                requestOverlay();
            } else if (tool === 'zoom') {
                zoomAtClient(e.clientX, e.clientY, viewRef.current.zoom * (e.altKey ? 1 / 1.5 : 1.5));
            }
            refreshCursor();
            requestOverlay();
        }

        function onOverlayPointerMove(e) {
            var pt = getDocPoint(e);
            var inside = isOverCanvas(e);
            pointerRef.current = { x: pt.x, y: pt.y, inside: inside };
            if (coordsRef.current) {
                coordsRef.current.textContent = insideDoc(pt) ? Math.floor(pt.x) + ', ' + Math.floor(pt.y) : '–, –';
            }
            updateGestureFromEvent(e);
            requestOverlay();
        }

        function finishGesture() {
            var g = gestureRef.current;
            if (!g) {
                return;
            }
            gestureRef.current = null;
            if (g.type === 'pan') {
                refreshCursor();
                return;
            }
            if (g.type === 'stroke') {
                touchLayer(g.layer);
                pushHistory(g.params.erase ? 'Erase' : 'Brush stroke');
                requestRender();
                bump();
            } else if (g.type === 'move') {
                if (g.changed && (g.dx !== 0 || g.dy !== 0)) {
                    if (g.layer.type === 'text' && g.layer.text) {
                        g.layer.text.x += g.dx;
                        g.layer.text.y += g.dy;
                        if (g.layer.text.bounds) {
                            g.layer.text.bounds.x += g.dx;
                            g.layer.text.bounds.y += g.dy;
                        }
                    }
                    touchLayer(g.layer);
                    pushHistory('Move layer');
                    bump();
                }
                requestRender();
            } else if (g.type === 'shape' || g.type === 'gradient') {
                if (g.changed) {
                    if (g.layer.type === 'text') {
                        g.layer.type = 'raster';
                        g.layer.text = null;
                    }
                    touchLayer(g.layer);
                    pushHistory(g.type === 'gradient' ? 'Gradient' : 'Shape');
                    bump();
                }
                requestRender();
            } else if (g.type === 'marquee') {
                previewRectRef.current = null;
                var rect = g.currentRect;
                setSelectionBoth(rect && rect.w >= 1 && rect.h >= 1 ? rect : null);
                bump();
                requestOverlay();
            } else if (g.type === 'crop') {
                var crop = g.currentRect;
                setCropBoth(crop && crop.w >= 1 && crop.h >= 1 ? crop : null);
                bump();
                requestOverlay();
            }
            refreshCursor();
            requestOverlay();
        }

        function onOverlayPointerUp(e) {
            var g = gestureRef.current;
            if (!g) {
                return;
            }
            if (g.type !== 'pan') {
                updateGestureFromEvent(e);
            }
            finishGesture();
        }

        function onOverlayPointerLeave() {
            if (gestureRef.current) {
                return;
            }
            pointerRef.current = { x: 0, y: 0, inside: false };
            if (coordsRef.current) {
                coordsRef.current.textContent = '–, –';
            }
            requestOverlay();
        }

        // ---- Text tool ------------------------------------------------------

        function findTextLayerAt(pt) {
            var doc = docRef.current;
            for (var i = doc.layers.length - 1; i >= 0; i--) {
                var layer = doc.layers[i];
                if (layer.type === 'text' && layer.visible && layer.text) {
                    var b = layer.text.bounds || measureTextBounds(layer.text);
                    if (pt.x >= b.x && pt.y >= b.y && pt.x <= b.x + b.w && pt.y <= b.y + b.h) {
                        return layer;
                    }
                }
            }
            return null;
        }

        function createTextLayerAt(pt) {
            var doc = docRef.current;
            var s = settingsRef.current;
            var layer = createLayerObject({ name: 'Text', width: doc.width, height: doc.height, type: 'text' });
            layer.text = {
                content: 'Text',
                x: Math.round(pt.x),
                y: Math.round(pt.y),
                fontSize: clamp(Math.round(s.fontSize), 1, 1000),
                fontFamily: s.fontFamily,
                bold: !!s.bold,
                italic: !!s.italic,
                color: s.primary
            };
            rasterizeTextLayer(layer);
            layer.rev = 1;
            insertLayerAboveActive(layer, doc);
            doc.activeLayerId = layer.id;
            pushHistory('Add text layer');
            requestRender();
            bump();
            setTextFocusTick(function (v) { return v + 1; });
        }

        function handleTextFocus() {
            var layer = getActiveLayer();
            if (layer && layer.type === 'text') {
                textSessionRef.current = { active: true, layerId: layer.id, pushed: false };
            }
        }

        function handleTextBlur() {
            textSessionRef.current = null;
        }

        function handleTextContentChange(e) {
            var layer = getActiveLayer();
            if (!layer || layer.type !== 'text') {
                return;
            }
            layer.text.content = e.target.value;
            rasterizeTextLayer(layer);
            touchLayer(layer);
            var session = textSessionRef.current;
            if (session && session.layerId === layer.id && session.pushed) {
                replaceTopHistory('Edit text');
            } else {
                pushHistory('Edit text');
                textSessionRef.current = { active: true, layerId: layer.id, pushed: true };
            }
            requestRender();
            bump();
        }

        function changeTextStyle(patch) {
            var layer = getActiveLayer();
            if (layer && layer.type === 'text' && layer.text) {
                var changed = false;
                Object.keys(patch).forEach(function (key) {
                    if (layer.text[key] !== patch[key]) {
                        layer.text[key] = patch[key];
                        changed = true;
                    }
                });
                if (!changed) {
                    return;
                }
                rasterizeTextLayer(layer);
                touchLayer(layer);
                pushHistory('Text style');
                requestRender();
                bump();
            } else {
                var mapped = {};
                Object.keys(patch).forEach(function (key) {
                    if (key === 'color') {
                        mapped.primary = patch[key];
                    } else {
                        mapped[key] = patch[key];
                    }
                });
                var next = Object.assign({}, settingsRef.current, mapped);
                settingsRef.current = next;
                setSettings(next);
                requestOverlay();
            }
        }

        // ---- Edit actions ---------------------------------------------------

        function clearPixels() {
            var layer = requirePaintableLayer();
            if (!layer) {
                return;
            }
            var doc = docRef.current;
            var bounds = selectionRef.current
                ? clampRectToDoc(selectionRef.current, doc.width, doc.height)
                : { x: 0, y: 0, w: doc.width, h: doc.height };
            if (bounds.w <= 0 || bounds.h <= 0) {
                return;
            }
            layer.ctx.clearRect(bounds.x, bounds.y, bounds.w, bounds.h);
            if (layer.type === 'text') {
                layer.type = 'raster';
                layer.text = null;
            }
            touchLayer(layer);
            pushHistory('Clear');
            requestRender();
            bump();
        }

        function fillWithPrimary() {
            var layer = requirePaintableLayer();
            if (!layer) {
                return;
            }
            var doc = docRef.current;
            var bounds = selectionRef.current
                ? clampRectToDoc(selectionRef.current, doc.width, doc.height)
                : { x: 0, y: 0, w: doc.width, h: doc.height };
            if (bounds.w <= 0 || bounds.h <= 0) {
                return;
            }
            layer.ctx.save();
            layer.ctx.globalAlpha = 1;
            layer.ctx.globalCompositeOperation = 'source-over';
            layer.ctx.fillStyle = settingsRef.current.primary;
            layer.ctx.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
            layer.ctx.restore();
            if (layer.type === 'text') {
                layer.type = 'raster';
                layer.text = null;
            }
            touchLayer(layer);
            pushHistory('Fill with primary color');
            requestRender();
            bump();
        }

        function nudge(key, amount) {
            var layer = getActiveLayer();
            if (!layer) {
                return;
            }
            var dx = 0;
            var dy = 0;
            if (key === 'ArrowLeft') {
                dx = -amount;
            } else if (key === 'ArrowRight') {
                dx = amount;
            } else if (key === 'ArrowUp') {
                dy = -amount;
            } else if (key === 'ArrowDown') {
                dy = amount;
            } else {
                return;
            }
            var doc = docRef.current;
            var img = layer.ctx.getImageData(0, 0, doc.width, doc.height);
            layer.ctx.clearRect(0, 0, doc.width, doc.height);
            layer.ctx.putImageData(img, dx, dy);
            if (layer.type === 'text' && layer.text) {
                layer.text.x += dx;
                layer.text.y += dy;
                if (layer.text.bounds) {
                    layer.text.bounds.x += dx;
                    layer.text.bounds.y += dy;
                }
            }
            touchLayer(layer);
            pushHistory('Nudge layer');
            requestRender();
            bump();
        }

        // ---- Crop & resize --------------------------------------------------

        function applyCropRect(rect) {
            var doc = docRef.current;
            var r = clampRectToDoc(rect || cropRectRef.current || { x: 0, y: 0, w: 0, h: 0 }, doc.width, doc.height);
            if (!r || r.w < 1 || r.h < 1) {
                toast('Drag a crop area first.');
                return;
            }
            if (r.w === doc.width && r.h === doc.height) {
                cancelCrop();
                return;
            }
            for (var i = 0; i < doc.layers.length; i++) {
                var layer = doc.layers[i];
                var next = createCanvas(r.w, r.h);
                var nctx = next.getContext('2d', { willReadFrequently: true });
                nctx.drawImage(layer.canvas, -r.x, -r.y);
                layer.canvas = next;
                layer.ctx = nctx;
                if (layer.text) {
                    layer.text.x -= r.x;
                    layer.text.y -= r.y;
                    layer.text.bounds = measureTextBounds(layer.text);
                }
                touchLayer(layer);
            }
            doc.width = r.w;
            doc.height = r.h;
            setCropBoth(null);
            setSelectionBoth(null);
            pushHistory('Crop');
            fitView();
            requestRender();
            bump();
            requestOverlay();
        }

        function confirmCrop() {
            if (!cropRectRef.current) {
                return;
            }
            applyCropRect(cropRectRef.current);
        }

        function cancelCrop() {
            if (!cropRectRef.current) {
                return;
            }
            setCropBoth(null);
            requestOverlay();
            bump();
        }

        function applyResize(newW, newH) {
            var doc = docRef.current;
            if (newW === doc.width && newH === doc.height) {
                setModal(null);
                return;
            }
            var oldW = doc.width;
            var oldH = doc.height;
            for (var i = 0; i < doc.layers.length; i++) {
                var layer = doc.layers[i];
                var next = createCanvas(newW, newH);
                var nctx = next.getContext('2d', { willReadFrequently: true });
                nctx.imageSmoothingEnabled = true;
                nctx.imageSmoothingQuality = 'high';
                nctx.drawImage(layer.canvas, 0, 0, oldW, oldH, 0, 0, newW, newH);
                layer.canvas = next;
                layer.ctx = nctx;
                if (layer.type === 'text' && layer.text) {
                    layer.text.x = layer.text.x * (newW / oldW);
                    layer.text.y = layer.text.y * (newH / oldH);
                    layer.text.fontSize = Math.max(1, Math.round(layer.text.fontSize * (newH / oldH)));
                    layer.text.bounds = measureTextBounds(layer.text);
                }
                touchLayer(layer);
            }
            doc.width = newW;
            doc.height = newH;
            setSelectionBoth(null);
            setCropBoth(null);
            setModal(null);
            pushHistory('Image size');
            fitView();
            requestRender();
            bump();
            requestOverlay();
        }

        // ---- Filters & adjustments ------------------------------------------

        function applyPixelFilter(kind) {
            var layer = requirePaintableLayer();
            if (!layer) {
                return;
            }
            var doc = docRef.current;
            var bounds = selectionRef.current
                ? clampRectToDoc(selectionRef.current, doc.width, doc.height)
                : { x: 0, y: 0, w: doc.width, h: doc.height };
            if (bounds.w <= 0 || bounds.h <= 0) {
                return;
            }
            var image = layer.ctx.getImageData(bounds.x, bounds.y, bounds.w, bounds.h);
            var fn = kind === 'invert' ? invertPixels : kind === 'grayscale' ? grayscalePixels : kind === 'sepia' ? sepiaPixels : null;
            if (!fn) {
                return;
            }
            fn(image.data);
            layer.ctx.putImageData(image, bounds.x, bounds.y);
            if (layer.type === 'text') {
                layer.type = 'raster';
                layer.text = null;
            }
            touchLayer(layer);
            var labels = { invert: 'Invert', grayscale: 'Grayscale', sepia: 'Sepia' };
            pushHistory(labels[kind] || 'Filter');
            requestRender();
            bump();
        }

        function openAdjustments() {
            var layer = requirePaintableLayer();
            if (!layer) {
                return;
            }
            var doc = docRef.current;
            var origFull = layer.ctx.getImageData(0, 0, doc.width, doc.height);
            var initial = { brightness: 0, contrast: 0, saturation: 0, hue: 0, blur: 0 };
            adjustRef.current = {
                layer: layer,
                wasText: layer.type === 'text',
                origFull: origFull,
                values: initial,
                selection: selectionRef.current ? Object.assign({}, selectionRef.current) : null,
                finalData: null
            };
            setAdjustValues(initial);
            setModal({ type: 'adjust' });
        }

        function handleAdjustChange(key, value) {
            var data = adjustRef.current;
            if (!data) {
                return;
            }
            var values = Object.assign({}, data.values);
            values[key] = value;
            data.values = values;
            setAdjustValues(values);
            var doc = docRef.current;
            var result = buildAdjustedImage(data.origFull, values, doc.width, doc.height, data.selection);
            data.finalData = result;
            data.layer.ctx.putImageData(result, 0, 0);
            requestRender();
        }

        function cancelAdjustments() {
            var data = adjustRef.current;
            if (data) {
                data.layer.ctx.putImageData(data.origFull, 0, 0);
            }
            adjustRef.current = null;
            setModal(null);
            requestRender();
            bump();
        }

        function commitAdjustments() {
            var data = adjustRef.current;
            if (!data) {
                setModal(null);
                return;
            }
            var layer = data.layer;
            var changed = ADJUST_KEYS.some(function (key) { return data.values[key] !== 0; });
            layer.ctx.putImageData(data.origFull, 0, 0);
            if (changed && data.finalData) {
                layer.ctx.putImageData(data.finalData, 0, 0);
                if (layer.type === 'text') {
                    layer.type = 'raster';
                    layer.text = null;
                }
                touchLayer(layer);
                pushHistory('Adjustments');
            }
            adjustRef.current = null;
            setModal(null);
            requestRender();
            bump();
        }

        // ---- Documents, files & projects -------------------------------------

        function loadDocumentAsCurrent(doc, historyLabel) {
            gestureRef.current = null;
            previewRectRef.current = null;
            opacityGestureRef.current = null;
            textSessionRef.current = null;
            adjustRef.current = null;
            docRef.current = doc;
            setSelectionBoth(null);
            setCropBoth(null);
            setRenaming(null);
            resetHistory(historyLabel);
            bump();
            requestRender();
            fitView();
            requestOverlay();
        }

        function createNewDocument(opts) {
            var doc = createDocument({
                name: opts.name || 'Untitled',
                width: opts.width,
                height: opts.height,
                background: opts.background
            });
            loadDocumentAsCurrent(doc, 'New document');
            setModal(null);
        }

        async function openImageFile(file) {
            try {
                var img = await loadImageFile(file);
                var w = img.naturalWidth || img.width;
                var h = img.naturalHeight || img.height;
                if (!w || !h) {
                    toast('That image has no usable dimensions.', 'error');
                    return;
                }
                var scale = Math.min(1, MAX_IMAGE_DIM / Math.max(w, h));
                w = Math.max(1, Math.round(w * scale));
                h = Math.max(1, Math.round(h * scale));
                var doc = createDocument({ name: stripExtension(file.name) || 'Untitled', width: w, height: h, background: 'transparent' });
                var layer = doc.layers[0];
                layer.name = 'Background';
                layer.ctx.drawImage(img, 0, 0, w, h);
                layer.rev = 1;
                setModal(null);
                loadDocumentAsCurrent(doc, 'Open image');
                if (scale < 1) {
                    toast('Image was scaled to ' + w + ' × ' + h + ' for performance.');
                } else {
                    toast('Opened ' + file.name, 'success');
                }
            } catch (err) {
                toast('Could not open that image file.', 'error');
            }
        }

        async function placeImageFile(file) {
            try {
                var img = await loadImageFile(file);
                var doc = docRef.current;
                var iw = img.naturalWidth || img.width;
                var ih = img.naturalHeight || img.height;
                if (!iw || !ih) {
                    return;
                }
                var scale = Math.min(1, doc.width / iw, doc.height / ih);
                var w = Math.max(1, Math.round(iw * scale));
                var h = Math.max(1, Math.round(ih * scale));
                var x = Math.round((doc.width - w) / 2);
                var y = Math.round((doc.height - h) / 2);
                var layer = createLayerObject({ name: stripExtension(file.name) || 'Image', width: doc.width, height: doc.height });
                layer.ctx.drawImage(img, x, y, w, h);
                layer.rev = 1;
                insertLayerAboveActive(layer, doc);
                doc.activeLayerId = layer.id;
                pushHistory('Place image');
                requestRender();
                bump();
                toast('Placed ' + file.name, 'success');
            } catch (err) {
                toast('Could not place that image file.', 'error');
            }
        }

        function handleOpenFileInput(e) {
            var file = e.target.files && e.target.files[0];
            e.target.value = '';
            if (file) {
                openImageFile(file);
            }
        }

        function handlePlaceFileInput(e) {
            var file = e.target.files && e.target.files[0];
            e.target.value = '';
            if (file) {
                placeImageFile(file);
            }
        }

        function triggerOpenFile() {
            if (openFileInputRef.current) {
                openFileInputRef.current.click();
            }
        }

        function triggerPlaceFile() {
            if (placeFileInputRef.current) {
                placeFileInputRef.current.click();
            }
        }

        function onViewportDrop(e) {
            e.preventDefault();
            var files = Array.prototype.slice.call((e.dataTransfer && e.dataTransfer.files) || []);
            for (var i = 0; i < files.length; i++) {
                if (files[i].type && files[i].type.indexOf('image/') === 0) {
                    placeImageFile(files[i]);
                    return;
                }
            }
            if (files.length) {
                toast('Drop an image file to place it on the canvas.', 'error');
            }
        }

        function makeThumbnail(doc) {
            renderCompositeNow();
            var source = compositeCanvasRef.current;
            var scale = Math.min(1, 200 / Math.max(doc.width, doc.height));
            var w = Math.max(1, Math.round(doc.width * scale));
            var h = Math.max(1, Math.round(doc.height * scale));
            var c = createCanvas(w, h);
            var ctx = c.getContext('2d');
            ctx.drawImage(source, 0, 0, w, h);
            return c.toDataURL('image/png');
        }

        function serializeDocument(doc, name) {
            return {
                name: name,
                width: doc.width,
                height: doc.height,
                activeLayerId: doc.activeLayerId,
                thumbnail: makeThumbnail(doc),
                layers: doc.layers.map(function (l) {
                    return {
                        id: l.id,
                        name: l.name,
                        visible: !!l.visible,
                        opacity: l.opacity,
                        blendMode: l.blendMode,
                        type: l.type,
                        dataUrl: l.canvas.toDataURL('image/png'),
                        text: l.type === 'text' && l.text ? {
                            content: l.text.content,
                            x: l.text.x,
                            y: l.text.y,
                            fontSize: l.text.fontSize,
                            fontFamily: l.text.fontFamily,
                            bold: !!l.text.bold,
                            italic: !!l.text.italic,
                            color: l.text.color
                        } : null
                    };
                })
            };
        }

        async function saveProjectAs(name) {
            var doc = docRef.current;
            try {
                renderCompositeNow();
                var payload = {
                    id: doc.projectId || undefined,
                    name: name,
                    document: serializeDocument(doc, name)
                };
                var res = await fetch('/api/projects', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                var data = {};
                try {
                    data = await res.json();
                } catch (err) {
                    data = {};
                }
                if (!res.ok || !data.project) {
                    toast(data.error || 'Could not save the project.', 'error');
                    return false;
                }
                doc.projectId = data.project.id;
                doc.name = data.project.name || name;
                setModal(null);
                bump();
                toast('Saved “' + doc.name + '”', 'success');
                return true;
            } catch (err) {
                toast('Could not reach the server to save the project.', 'error');
                return false;
            }
        }

        function quickSave() {
            var doc = docRef.current;
            if (doc.projectId) {
                saveProjectAs(doc.name);
            } else {
                setModal({ type: 'save' });
            }
        }

        async function openProject(id) {
            try {
                var res = await fetch('/api/projects/' + encodeURIComponent(id));
                var data = {};
                try {
                    data = await res.json();
                } catch (err) {
                    data = {};
                }
                if (!res.ok || !data.project) {
                    toast(data.error || 'Could not open the project.', 'error');
                    return false;
                }
                var project = data.project;
                var d = project.document;
                var doc = {
                    name: project.name,
                    width: d.width,
                    height: d.height,
                    layers: [],
                    activeLayerId: null,
                    projectId: project.id,
                    layerCounter: Math.max(1, d.layers.length)
                };
                for (var i = 0; i < d.layers.length; i++) {
                    var l = d.layers[i];
                    var layer = createLayerObject({
                        id: l.id,
                        name: l.name,
                        width: d.width,
                        height: d.height,
                        type: l.type,
                        visible: l.visible,
                        opacity: l.opacity,
                        blendMode: l.blendMode
                    });
                    await drawDataUrlToLayer(layer, l.dataUrl);
                    layer.rev = 1;
                    if (l.type === 'text' && l.text) {
                        layer.text = {
                            content: l.text.content,
                            x: l.text.x,
                            y: l.text.y,
                            fontSize: l.text.fontSize,
                            fontFamily: l.text.fontFamily,
                            bold: !!l.text.bold,
                            italic: !!l.text.italic,
                            color: l.text.color
                        };
                        layer.text.bounds = measureTextBounds(layer.text);
                    }
                    doc.layers.push(layer);
                }
                var activeExists = false;
                for (var j = 0; j < doc.layers.length; j++) {
                    if (doc.layers[j].id === d.activeLayerId) {
                        activeExists = true;
                        break;
                    }
                }
                doc.activeLayerId = activeExists ? d.activeLayerId : doc.layers[doc.layers.length - 1].id;
                setModal(null);
                loadDocumentAsCurrent(doc, 'Open project');
                toast('Opened “' + doc.name + '”', 'success');
                return true;
            } catch (err) {
                toast('Could not open that project.', 'error');
                return false;
            }
        }

        async function deleteProject(id) {
            try {
                var res = await fetch('/api/projects/' + encodeURIComponent(id), { method: 'DELETE' });
                var data = {};
                try {
                    data = await res.json();
                } catch (err) {
                    data = {};
                }
                if (!res.ok) {
                    toast(data.error || 'Could not delete the project.', 'error');
                    return false;
                }
                if (docRef.current.projectId === id) {
                    docRef.current.projectId = null;
                    bump();
                }
                toast('Project deleted.', 'success');
                return true;
            } catch (err) {
                toast('Could not reach the server.', 'error');
                return false;
            }
        }

        function exportImage(format) {
            var doc = docRef.current;
            renderCompositeNow();
            var source = compositeCanvasRef.current;
            if (!source) {
                return;
            }
            var baseName = String(doc.name || 'neng-photo').trim().replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'neng-photo';
            var filename = baseName + (format === 'jpeg' ? '.jpg' : '.png');
            function done(blob) {
                if (!blob) {
                    toast('Export failed.', 'error');
                    return;
                }
                var url = URL.createObjectURL(blob);
                var a = document.createElement('a');
                a.href = url;
                a.download = filename;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
                toast('Exported ' + filename, 'success');
            }
            if (format === 'jpeg') {
                var tmp = createCanvas(doc.width, doc.height);
                var tctx = tmp.getContext('2d');
                tctx.fillStyle = '#ffffff';
                tctx.fillRect(0, 0, tmp.width, tmp.height);
                tctx.drawImage(source, 0, 0);
                tmp.toBlob(done, 'image/jpeg', 0.92);
            } else {
                source.toBlob(done, 'image/png');
            }
        }

        // ---- Escape handling -------------------------------------------------

        function handleEscape(e) {
            if (e && e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) {
                e.target.blur();
                return;
            }
            if (cropRectRef.current) {
                cancelCrop();
                return;
            }
            if (selectionRef.current) {
                setSelectionBoth(null);
                requestOverlay();
                bump();
                return;
            }
            var g = gestureRef.current;
            if (g && (g.type === 'shape' || g.type === 'gradient' || g.type === 'move')) {
                g.layer.ctx.putImageData(g.orig, 0, 0);
                gestureRef.current = null;
                requestRender();
                refreshCursor();
                requestOverlay();
            }
        }

        // ---- Effects ----------------------------------------------------------

        actionsRef.current = {
            undo: undo,
            redo: redo,
            refreshCursor: refreshCursor,
            setTool: setTool,
            adjustBrushSize: adjustBrushSize,
            swapColors: swapColors,
            resetColors: resetColors,
            nudge: nudge,
            quickSave: quickSave,
            openSaveModal: function () { setModal({ type: 'save' }); },
            openNewModal: function () { setModal({ type: 'new' }); },
            openFileDialog: triggerOpenFile,
            openShortcuts: function () { setModal({ type: 'shortcuts' }); },
            addLayer: addLayer,
            duplicateLayer: duplicateLayer,
            mergeDown: mergeDown,
            clearSelection: clearSelectionAction,
            selectAll: selectAll,
            applyPixelFilter: applyPixelFilter,
            openAdjustments: openAdjustments,
            fitView: fitView,
            setZoom100: setZoom100,
            zoomIn: zoomIn,
            zoomOut: zoomOut,
            fillWithPrimary: fillWithPrimary,
            clearPixels: clearPixels,
            confirmCrop: confirmCrop,
            escape: handleEscape
        };

        useLayoutEffect(function () {
            pushHistory('New document');
            fitView();
            renderCompositeNow();
            drawOverlayNow();
            bump();
            return function () {
                if (rafRef.current) {
                    cancelAnimationFrame(rafRef.current);
                }
                if (overlayRafRef.current) {
                    cancelAnimationFrame(overlayRafRef.current);
                }
            };
        }, []);

        useEffect(function () {
            if (!selection) {
                return undefined;
            }
            var raf = 0;
            var start = performance.now();
            function loop(now) {
                antsRef.current = ((now - start) / 60) % 8;
                drawOverlayNow();
                raf = requestAnimationFrame(loop);
            }
            raf = requestAnimationFrame(loop);
            return function () {
                cancelAnimationFrame(raf);
            };
        }, [selection]);

        useEffect(function () {
            var vp = viewportRef.current;
            if (!vp) {
                return undefined;
            }
            function onWheel(e) {
                e.preventDefault();
                var delta = e.deltaY;
                if (e.deltaMode === 1) {
                    delta *= 16;
                } else if (e.deltaMode === 2) {
                    delta *= 400;
                }
                var cur = viewRef.current;
                var factor = Math.exp(-delta * 0.0015);
                var nextZoom = clamp(cur.zoom * factor, ZOOM_MIN, ZOOM_MAX);
                if (nextZoom === cur.zoom) {
                    return;
                }
                var rect = vp.getBoundingClientRect();
                var rx = e.clientX - rect.left;
                var ry = e.clientY - rect.top;
                var docX = (rx - cur.panX) / cur.zoom;
                var docY = (ry - cur.panY) / cur.zoom;
                setViewBoth({ zoom: nextZoom, panX: rx - docX * nextZoom, panY: ry - docY * nextZoom });
            }
            vp.addEventListener('wheel', onWheel, { passive: false });
            return function () {
                vp.removeEventListener('wheel', onWheel);
            };
        }, []);

        useEffect(function () {
            if (!textFocusTick) {
                return undefined;
            }
            // Defer: the browser's mousedown default action on the canvas can
            // blur the freshly-focused textarea right after a click.
            var timer = setTimeout(function () {
                var layer = getActiveLayer();
                if (layer && layer.type === 'text' && textInputRef.current) {
                    var el = textInputRef.current;
                    el.focus();
                    if (el.select) {
                        el.select();
                    }
                }
            }, 0);
            return function () {
                clearTimeout(timer);
            };
        }, [textFocusTick]);

        useEffect(function () {
            function isTypingTarget(target) {
                if (!target) {
                    return false;
                }
                var tag = target.tagName;
                return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
            }
            function onKeyDown(e) {
                if (modalRef.current) {
                    return;
                }
                var a = actionsRef.current;
                if (e.key === 'Escape') {
                    a.escape(e);
                    return;
                }
                var typing = isTypingTarget(e.target);
                if (e.code === 'Space' && !typing) {
                    if (!spaceRef.current) {
                        spaceRef.current = true;
                        a.refreshCursor();
                    }
                    e.preventDefault();
                    return;
                }
                if (typing) {
                    return;
                }
                if (e.key === '?') {
                    e.preventDefault();
                    a.openShortcuts();
                    return;
                }
                var mod = e.ctrlKey || e.metaKey;
                var key = e.key.toLowerCase();
                if (mod) {
                    if (key === 'z') {
                        e.preventDefault();
                        if (e.shiftKey) {
                            a.redo();
                        } else {
                            a.undo();
                        }
                        return;
                    }
                    if (key === 'y') {
                        e.preventDefault();
                        a.redo();
                        return;
                    }
                    if (key === 's') {
                        e.preventDefault();
                        if (e.shiftKey) {
                            a.openSaveModal();
                        } else {
                            a.quickSave();
                        }
                        return;
                    }
                    if (key === 'o') {
                        e.preventDefault();
                        a.openFileDialog();
                        return;
                    }
                    if (key === 'n') {
                        e.preventDefault();
                        if (e.shiftKey) {
                            a.addLayer();
                        } else {
                            a.openNewModal();
                        }
                        return;
                    }
                    if (key === 'j') {
                        e.preventDefault();
                        a.duplicateLayer();
                        return;
                    }
                    if (key === 'e') {
                        e.preventDefault();
                        a.mergeDown();
                        return;
                    }
                    if (key === 'd') {
                        e.preventDefault();
                        a.clearSelection();
                        return;
                    }
                    if (key === 'a') {
                        e.preventDefault();
                        a.selectAll();
                        return;
                    }
                    if (key === 'i') {
                        e.preventDefault();
                        a.applyPixelFilter('invert');
                        return;
                    }
                    if (key === 'u') {
                        e.preventDefault();
                        a.openAdjustments();
                        return;
                    }
                    if (key === '0') {
                        e.preventDefault();
                        a.fitView();
                        return;
                    }
                    if (key === '1') {
                        e.preventDefault();
                        a.setZoom100();
                        return;
                    }
                    if (key === '=' || key === '+') {
                        e.preventDefault();
                        a.zoomIn();
                        return;
                    }
                    if (key === '-') {
                        e.preventDefault();
                        a.zoomOut();
                        return;
                    }
                    return;
                }
                if (e.altKey) {
                    if (e.key === 'Backspace' || e.key === 'Delete') {
                        e.preventDefault();
                        a.fillWithPrimary();
                    }
                    return;
                }
                if (e.key === 'Delete' || e.key === 'Backspace') {
                    e.preventDefault();
                    a.clearPixels();
                    return;
                }
                if (e.key === 'Enter') {
                    if (cropRectRef.current) {
                        e.preventDefault();
                        a.confirmCrop();
                    }
                    return;
                }
                if (e.key === '[') {
                    e.preventDefault();
                    a.adjustBrushSize(-1);
                    return;
                }
                if (e.key === ']') {
                    e.preventDefault();
                    a.adjustBrushSize(1);
                    return;
                }
                if (e.key.indexOf('Arrow') === 0) {
                    e.preventDefault();
                    a.nudge(e.key, e.shiftKey ? 10 : 1);
                    return;
                }
                if (key === 'x') {
                    a.swapColors();
                    return;
                }
                if (key === 'd') {
                    a.resetColors();
                    return;
                }
                if (TOOL_SHORTCUTS[key]) {
                    a.setTool(TOOL_SHORTCUTS[key]);
                }
            }
            function onKeyUp(e) {
                if (e.code === 'Space') {
                    spaceRef.current = false;
                    actionsRef.current.refreshCursor();
                }
            }
            function onWindowBlur() {
                spaceRef.current = false;
                actionsRef.current.refreshCursor();
            }
            window.addEventListener('keydown', onKeyDown);
            window.addEventListener('keyup', onKeyUp);
            window.addEventListener('blur', onWindowBlur);
            return function () {
                window.removeEventListener('keydown', onKeyDown);
                window.removeEventListener('keyup', onKeyUp);
                window.removeEventListener('blur', onWindowBlur);
            };
        }, []);

        // ---- Menus ------------------------------------------------------------

        function renderMenus() {
            var doc = docRef.current;
            var active = getActiveLayer();
            var activeIdx = activeLayerIndex();
            var hasSelection = !!selection;
            var hasCrop = !!cropRect;
            var canUndo = historyRef.current.index > 0;
            var canRedo = historyRef.current.index < historyRef.current.entries.length - 1;
            var menus = [
                {
                    label: 'File',
                    items: [
                        { label: 'New…', shortcut: 'Ctrl+N', action: function () { setModal({ type: 'new' }); } },
                        { label: 'Open Image…', shortcut: 'Ctrl+O', action: triggerOpenFile },
                        { label: 'Place Image…', action: triggerPlaceFile },
                        { divider: true },
                        { label: 'Save Project', shortcut: 'Ctrl+S', action: quickSave },
                        { label: 'Save Project As…', shortcut: 'Ctrl+Shift+S', action: function () { setModal({ type: 'save' }); } },
                        { label: 'Open Project…', action: function () { setModal({ type: 'open' }); } },
                        { divider: true },
                        { label: 'Export PNG', action: function () { exportImage('png'); } },
                        { label: 'Export JPEG', action: function () { exportImage('jpeg'); } }
                    ]
                },
                {
                    label: 'Edit',
                    items: [
                        { label: 'Undo', shortcut: 'Ctrl+Z', action: undo, disabled: !canUndo },
                        { label: 'Redo', shortcut: 'Ctrl+Shift+Z', action: redo, disabled: !canRedo },
                        { divider: true },
                        { label: 'Fill with Primary Color', shortcut: 'Alt+Backspace', action: fillWithPrimary, disabled: !active },
                        { label: 'Clear', shortcut: 'Delete', action: clearPixels, disabled: !active },
                        { divider: true },
                        { label: 'Select All', shortcut: 'Ctrl+A', action: selectAll },
                        { label: 'Deselect', shortcut: 'Ctrl+D', action: clearSelectionAction, disabled: !hasSelection },
                        { label: 'Crop to Selection', action: function () { if (selectionRef.current) { applyCropRect(clampRectToDoc(selectionRef.current, docRef.current.width, docRef.current.height)); } }, disabled: !hasSelection }
                    ]
                },
                {
                    label: 'Image',
                    items: [
                        { label: 'Adjustments…', shortcut: 'Ctrl+U', action: openAdjustments, disabled: !active },
                        { label: 'Invert', shortcut: 'Ctrl+I', action: function () { applyPixelFilter('invert'); }, disabled: !active },
                        { label: 'Grayscale', action: function () { applyPixelFilter('grayscale'); }, disabled: !active },
                        { label: 'Sepia', action: function () { applyPixelFilter('sepia'); }, disabled: !active },
                        { divider: true },
                        { label: 'Image Size…', action: function () { setModal({ type: 'resize' }); } },
                        { divider: true },
                        { label: 'Apply Crop', shortcut: 'Enter', action: confirmCrop, disabled: !hasCrop },
                        { label: 'Cancel Crop', shortcut: 'Esc', action: cancelCrop, disabled: !hasCrop }
                    ]
                },
                {
                    label: 'Layer',
                    items: [
                        { label: 'New Layer', shortcut: 'Ctrl+Shift+N', action: addLayer },
                        { label: 'Duplicate Layer', shortcut: 'Ctrl+J', action: duplicateLayer, disabled: !active },
                        { label: 'Delete Layer', action: deleteLayer, disabled: doc.layers.length <= 1 },
                        { divider: true },
                        { label: 'Bring Forward', action: function () { moveLayer(1); }, disabled: activeIdx < 0 || activeIdx >= doc.layers.length - 1 },
                        { label: 'Send Backward', action: function () { moveLayer(-1); }, disabled: activeIdx <= 0 },
                        { divider: true },
                        { label: 'Merge Down', shortcut: 'Ctrl+E', action: mergeDown, disabled: activeIdx <= 0 },
                        { label: 'Flatten Image', action: flattenImage },
                        { divider: true },
                        { label: 'Flip Horizontal', action: function () { transformLayer('flip-h'); }, disabled: !active },
                        { label: 'Flip Vertical', action: function () { transformLayer('flip-v'); }, disabled: !active },
                        { label: 'Rotate 90° Clockwise', action: function () { transformLayer('rotate-cw'); }, disabled: !active },
                        { label: 'Rotate 90° Counter-Clockwise', action: function () { transformLayer('rotate-ccw'); }, disabled: !active },
                        { label: 'Rotate 180°', action: function () { transformLayer('rotate-180'); }, disabled: !active }
                    ]
                },
                {
                    label: 'View',
                    items: [
                        { label: 'Zoom In', shortcut: 'Ctrl+=', action: zoomIn },
                        { label: 'Zoom Out', shortcut: 'Ctrl+-', action: zoomOut },
                        { label: 'Fit on Screen', shortcut: 'Ctrl+0', action: fitView },
                        { label: 'Actual Pixels (100%)', shortcut: 'Ctrl+1', action: setZoom100 }
                    ]
                },
                {
                    label: 'Help',
                    items: [
                        { label: 'Keyboard Shortcuts', action: function () { setModal({ type: 'shortcuts' }); } },
                        { label: 'About Neng Photos', action: function () { setModal({ type: 'shortcuts' }); } }
                    ]
                }
            ];
            return <MenuBar menus={menus} />;
        }

        // ---- Toolbar ------------------------------------------------------------

        function renderToolbar() {
            return (
                <aside className="toolbar">
                    {TOOL_GROUPS.map(function (group, gi) {
                        return (
                            <React.Fragment key={gi}>
                                {group.map(function (id) {
                                    var tool = TOOL_BY_ID[id];
                                    return (
                                        <button
                                            key={id}
                                            type="button"
                                            className={'tool-btn' + (settings.tool === id ? ' active' : '')}
                                            title={tool.label + ' (' + tool.shortcut + ')'}
                                            onClick={function () { setTool(id); }}
                                        >
                                            <Icon name={tool.icon} size={19} />
                                        </button>
                                    );
                                })}
                                {gi < TOOL_GROUPS.length - 1 ? <div className="toolbar-sep" /> : null}
                            </React.Fragment>
                        );
                    })}
                    <div className="toolbar-spacer" />
                    <div className="swatches">
                        <button type="button" className="swatch-secondary" style={{ background: settings.secondary }} title="Background color — click to change" onClick={function () { if (secondaryInputRef.current) { secondaryInputRef.current.click(); } }} />
                        <button type="button" className="swatch-primary" style={{ background: settings.primary }} title="Foreground color — click to change" onClick={function () { if (primaryInputRef.current) { primaryInputRef.current.click(); } }} />
                        <button type="button" className="swatch-swap" title="Swap colors (X)" onClick={swapColors}><Icon name="swap" size={12} /></button>
                        <button type="button" className="swatch-reset" title="Reset to black / white (D)" onClick={resetColors}><span className="mini-sw primary" /><span className="mini-sw secondary" /></button>
                    </div>
                </aside>
            );
        }

        // ---- Options bar --------------------------------------------------------

        function renderOptionsBar() {
            var s = settings;
            var tool = s.tool;
            var meta = TOOL_BY_ID[tool];
            var active = getActiveLayer();
            var activeText = active && active.type === 'text' && active.text ? active.text : null;
            var controls = null;

            if (tool === 'brush' || tool === 'eraser') {
                var sizeKey = tool === 'eraser' ? 'eraserSize' : 'brushSize';
                var opacityKey = tool === 'eraser' ? 'eraserOpacity' : 'brushOpacity';
                controls = (
                    <React.Fragment>
                        <RangeControl label="Size" value={s[sizeKey]} min={1} max={400} unit="px" onChange={function (v) { updateSetting(sizeKey, v); }} />
                        {tool === 'brush' ? (
                            <RangeControl label="Hardness" value={s.brushHardness} min={0} max={100} unit="%" onChange={function (v) { updateSetting('brushHardness', v); }} />
                        ) : null}
                        <RangeControl label="Opacity" value={s[opacityKey]} min={1} max={100} unit="%" onChange={function (v) { updateSetting(opacityKey, v); }} />
                        <div className="opt-group">
                            <span className="opt-label">Color</span>
                            <span className="bg-choice" style={{ background: s.primary }} />
                        </div>
                    </React.Fragment>
                );
            } else if (tool === 'bucket') {
                controls = (
                    <React.Fragment>
                        <RangeControl label="Tolerance" value={s.bucketTolerance} min={0} max={255} onChange={function (v) { updateSetting('bucketTolerance', v); }} />
                        <div className="opt-group">
                            <span className="opt-label">Color</span>
                            <span className="bg-choice" style={{ background: s.primary }} />
                        </div>
                    </React.Fragment>
                );
            } else if (tool === 'gradient') {
                controls = (
                    <React.Fragment>
                        <div className="opt-group">
                            <span className="opt-label">Type</span>
                            <select className="select" value={s.gradientType} onChange={function (e) { updateSetting('gradientType', e.target.value); }}>
                                <option value="linear">Linear</option>
                                <option value="radial">Radial</option>
                            </select>
                        </div>
                        <div className="opt-group">
                            <span className="opt-label">Fade to</span>
                            <select className="select" value={s.gradientToSecondary ? 'secondary' : 'transparent'} onChange={function (e) { updateSetting('gradientToSecondary', e.target.value === 'secondary'); }}>
                                <option value="transparent">Transparent</option>
                                <option value="secondary">Background color</option>
                            </select>
                        </div>
                        <div className="opt-group">
                            <span className="opt-label">From</span>
                            <span className="bg-choice" style={{ background: s.primary }} />
                            <span className="opt-label">to</span>
                            <span className="bg-choice" style={{ background: s.gradientToSecondary ? s.secondary : 'transparent' }} />
                        </div>
                    </React.Fragment>
                );
            } else if (tool === 'rect' || tool === 'ellipse') {
                controls = (
                    <React.Fragment>
                        <label className="check-label">
                            <input type="checkbox" checked={s.shapeFill} onChange={function (e) { updateSetting('shapeFill', e.target.checked); }} />
                            Fill
                        </label>
                        <label className="check-label">
                            <input type="checkbox" checked={s.shapeStroke} onChange={function (e) { updateSetting('shapeStroke', e.target.checked); }} />
                            Stroke
                        </label>
                        <RangeControl label="Width" value={s.shapeStrokeWidth} min={1} max={100} unit="px" onChange={function (v) { updateSetting('shapeStrokeWidth', v); }} />
                        <div className="opt-group">
                            <span className="opt-label">Fill</span>
                            <span className="bg-choice" style={{ background: s.primary }} title="Fill uses the primary color" />
                            <span className="opt-label">Stroke</span>
                            <span className="bg-choice" style={{ background: s.secondary }} title="Stroke uses the background color" />
                        </div>
                    </React.Fragment>
                );
            } else if (tool === 'line') {
                controls = <RangeControl label="Width" value={s.lineWidth} min={1} max={100} unit="px" onChange={function (v) { updateSetting('lineWidth', v); }} />;
            } else if (tool === 'marquee') {
                controls = (
                    <React.Fragment>
                        <button type="button" className="btn small" onClick={selectAll}>Select All</button>
                        <button type="button" className="btn small" onClick={clearSelectionAction} disabled={!selection}>Deselect</button>
                        <button type="button" className="btn small" onClick={clearPixels} disabled={!active}>Clear Area</button>
                        {selection ? <span className="opt-value">{Math.round(selection.w)} × {Math.round(selection.h)} px</span> : null}
                    </React.Fragment>
                );
            } else if (tool === 'crop') {
                controls = (
                    <React.Fragment>
                        <button type="button" className="btn small primary" onClick={confirmCrop} disabled={!cropRect}>Apply Crop</button>
                        <button type="button" className="btn small" onClick={cancelCrop} disabled={!cropRect}>Cancel</button>
                        <button type="button" className="btn small" onClick={function () { if (selectionRef.current) { applyCropRect(clampRectToDoc(selectionRef.current, docRef.current.width, docRef.current.height)); } }} disabled={!selection}>Crop to Selection</button>
                        {cropRect ? <span className="opt-value">{Math.round(cropRect.w)} × {Math.round(cropRect.h)} px</span> : null}
                    </React.Fragment>
                );
            } else if (tool === 'zoom') {
                controls = (
                    <React.Fragment>
                        <button type="button" className="btn small" onClick={zoomIn}>Zoom In</button>
                        <button type="button" className="btn small" onClick={zoomOut}>Zoom Out</button>
                        <button type="button" className="btn small" onClick={fitView}>Fit</button>
                        <button type="button" className="btn small" onClick={setZoom100}>100%</button>
                    </React.Fragment>
                );
            } else if (tool === 'text') {
                var styleTarget = activeText || s;
                var textColor = activeText ? activeText.color : s.primary;
                controls = (
                    <React.Fragment>
                        <div className="opt-group">
                            <span className="opt-label">Font</span>
                            <select className="select" value={styleTarget.fontFamily} onChange={function (e) { changeTextStyle({ fontFamily: e.target.value }); }}>
                                {FONT_FAMILIES.map(function (f) {
                                    return <option key={f.value} value={f.value}>{f.label}</option>;
                                })}
                            </select>
                        </div>
                        <RangeControl label="Size" value={clamp(Math.round(styleTarget.fontSize), 6, 400)} min={6} max={400} unit="px" onChange={function (v) { changeTextStyle({ fontSize: v }); }} />
                        <button type="button" className={'toggle-btn' + (styleTarget.bold ? ' on' : '')} title="Bold" onClick={function () { changeTextStyle({ bold: !styleTarget.bold }); }}>B</button>
                        <button type="button" className={'toggle-btn' + (styleTarget.italic ? ' on' : '')} title="Italic" style={{ fontStyle: 'italic', fontFamily: 'Georgia, serif' }} onClick={function () { changeTextStyle({ italic: !styleTarget.italic }); }}>I</button>
                        <input type="color" value={textColor} title="Text color" onChange={function (e) { changeTextStyle({ color: e.target.value }); }} />
                        <textarea
                            ref={textInputRef}
                            className="text-content-input"
                            placeholder={activeText ? 'Edit text…' : 'Click the canvas to add text'}
                            disabled={!activeText}
                            rows={2}
                            value={activeText ? activeText.content : ''}
                            onFocus={handleTextFocus}
                            onBlur={handleTextBlur}
                            onChange={handleTextContentChange}
                            spellCheck={false}
                        />
                    </React.Fragment>
                );
            }

            return (
                <div className="options-bar">
                    <div className="options-tool">
                        <Icon name={meta.icon} size={17} />
                        <span>{meta.label}</span>
                    </div>
                    <div className="options-divider" />
                    <div className="options-controls">{controls}</div>
                    <div className="options-hint">{meta.hint}</div>
                </div>
            );
        }

        // ---- Sidebar ------------------------------------------------------------

        function renderSidebar() {
            var doc = docRef.current;
            var active = getActiveLayer();
            var activeIdx = activeLayerIndex();
            var ordered = doc.layers.slice().reverse();
            var canMoveUp = activeIdx >= 0 && activeIdx < doc.layers.length - 1;
            var canMoveDown = activeIdx > 0;
            return (
                <aside className="sidebar">
                    <section className="panel">
                        <div className="panel-header">
                            <span className="panel-title">Layers</span>
                            <span className="panel-badge">{doc.layers.length}</span>
                        </div>
                        <div className="layer-controls">
                            <select className="select-sm" value={active ? active.blendMode : 'source-over'} disabled={!active} onChange={function (e) { handleBlendChange(e.target.value); }} title="Blend mode">
                                {BLEND_MODES.map(function (mode) {
                                    return <option key={mode.value} value={mode.value}>{mode.label}</option>;
                                })}
                            </select>
                            <div className="opacity-control">
                                <span className="label-sm">Opacity</span>
                                <input
                                    type="range"
                                    min="0"
                                    max="100"
                                    value={active ? Math.round(active.opacity * 100) : 100}
                                    disabled={!active}
                                    onPointerDown={handleOpacityPointerDown}
                                    onPointerUp={handleOpacityPointerUp}
                                    onPointerCancel={handleOpacityPointerUp}
                                    onKeyDown={handleOpacityPointerDown}
                                    onKeyUp={handleOpacityPointerUp}
                                    onBlur={handleOpacityPointerUp}
                                    onChange={handleOpacityChange}
                                />
                                <span className="value-sm">{active ? Math.round(active.opacity * 100) + '%' : '–'}</span>
                            </div>
                        </div>
                        <div className="layer-list">
                            {ordered.map(function (layer) {
                                var isActive = layer.id === doc.activeLayerId;
                                var isRenaming = renaming && renaming.id === layer.id;
                                return (
                                    <div
                                        key={layer.id}
                                        className={'layer-row' + (isActive ? ' active' : '') + (!layer.visible ? ' hidden-layer' : '')}
                                        onClick={function () { if (!isRenaming) { selectLayer(layer.id); } }}
                                    >
                                        <button
                                            type="button"
                                            className="icon-btn eye"
                                            title={layer.visible ? 'Hide layer' : 'Show layer'}
                                            onClick={function (e) { e.stopPropagation(); toggleVisibility(layer.id); }}
                                        >
                                            <Icon name={layer.visible ? 'eye' : 'eyeOff'} size={16} />
                                        </button>
                                        <div className="layer-thumb-wrap">
                                            <LayerThumb layer={layer} docWidth={doc.width} docHeight={doc.height} tick={revision} />
                                        </div>
                                        <div className="layer-info">
                                            {isRenaming ? (
                                                <input
                                                    className="rename-input"
                                                    autoFocus
                                                    value={renaming.value}
                                                    maxLength={80}
                                                    onClick={function (e) { e.stopPropagation(); }}
                                                    onChange={function (e) { setRenaming({ id: layer.id, value: e.target.value }); }}
                                                    onBlur={commitRename}
                                                    onKeyDown={function (e) {
                                                        if (e.key === 'Enter') {
                                                            e.preventDefault();
                                                            e.currentTarget.blur();
                                                        } else if (e.key === 'Escape') {
                                                            renameCancelRef.current = true;
                                                            e.currentTarget.blur();
                                                        }
                                                    }}
                                                />
                                            ) : (
                                                <span
                                                    className="layer-name"
                                                    title="Double-click to rename"
                                                    onDoubleClick={function (e) {
                                                        e.stopPropagation();
                                                        selectLayer(layer.id);
                                                        renameCancelRef.current = false;
                                                        setRenaming({ id: layer.id, value: layer.name });
                                                    }}
                                                >
                                                    {layer.name}
                                                </span>
                                            )}
                                            <span className="layer-meta">
                                                {(layer.type === 'text' ? 'T · ' : '') + Math.round(layer.opacity * 100) + '%' + (layer.blendMode !== 'source-over' ? ' · ' + blendLabelFor(layer.blendMode) : '')}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        <div className="layer-actions">
                            <button type="button" className="icon-btn" title="New layer (Ctrl+Shift+N)" onClick={addLayer}><Icon name="plus" size={17} /></button>
                            <button type="button" className="icon-btn" title="Duplicate layer (Ctrl+J)" onClick={duplicateLayer} disabled={!active}><Icon name="duplicate" size={16} /></button>
                            <button type="button" className="icon-btn" title="Move layer up" onClick={function () { moveLayer(1); }} disabled={!canMoveUp}><Icon name="up" size={16} /></button>
                            <button type="button" className="icon-btn" title="Move layer down" onClick={function () { moveLayer(-1); }} disabled={!canMoveDown}><Icon name="down" size={16} /></button>
                            <span className="spacer" />
                            <button type="button" className="icon-btn" title="Merge down (Ctrl+E)" onClick={mergeDown} disabled={activeIdx <= 0}><Icon name="mergeDown" size={16} /></button>
                            <button type="button" className="icon-btn danger" title={doc.layers.length <= 1 ? 'Cannot delete the only layer' : 'Delete layer'} onClick={deleteLayer} disabled={doc.layers.length <= 1}><Icon name="trash" size={16} /></button>
                        </div>
                    </section>
                    <section className="panel">
                        <div className="panel-header">
                            <span className="panel-title">Adjust &amp; Transform</span>
                        </div>
                        <div className="quick-grid">
                            <button type="button" className="quick-btn wide" onClick={openAdjustments} disabled={!active}><Icon name="sliders" size={15} /><span>Adjustments…</span></button>
                            <button type="button" className="quick-btn" onClick={function () { applyPixelFilter('invert'); }} disabled={!active}><Icon name="invert" size={15} /><span>Invert</span></button>
                            <button type="button" className="quick-btn" onClick={function () { applyPixelFilter('grayscale'); }} disabled={!active}><Icon name="image" size={15} /><span>Grayscale</span></button>
                            <button type="button" className="quick-btn" onClick={function () { applyPixelFilter('sepia'); }} disabled={!active}><Icon name="image" size={15} /><span>Sepia</span></button>
                            <button type="button" className="quick-btn" onClick={function () { setModal({ type: 'resize' }); }}><Icon name="resize" size={15} /><span>Image Size…</span></button>
                            <button type="button" className="quick-btn" onClick={function () { transformLayer('flip-h'); }} disabled={!active}><Icon name="flipH" size={15} /><span>Flip H</span></button>
                            <button type="button" className="quick-btn" onClick={function () { transformLayer('flip-v'); }} disabled={!active}><Icon name="flipV" size={15} /><span>Flip V</span></button>
                            <button type="button" className="quick-btn" onClick={function () { transformLayer('rotate-ccw'); }} disabled={!active}><Icon name="rotateCcw" size={15} /><span>Rotate CCW</span></button>
                            <button type="button" className="quick-btn" onClick={function () { transformLayer('rotate-cw'); }} disabled={!active}><Icon name="rotateCw" size={15} /><span>Rotate CW</span></button>
                            <button type="button" className="quick-btn wide" onClick={function () { transformLayer('rotate-180'); }} disabled={!active}><Icon name="rotateCw" size={15} /><span>Rotate 180°</span></button>
                        </div>
                        <p className="panel-note">
                            Filters and transforms apply to the active layer{selection ? '; filters stay inside the active selection' : ''}. Double-click a layer name to rename it.
                        </p>
                    </section>
                </aside>
            );
        }

        // ---- Status bar & top bar -----------------------------------------------

        function renderStatusBar() {
            var doc = docRef.current;
            var info = doc.width + ' × ' + doc.height + ' px';
            if (selection) {
                info += ' · Selection ' + Math.round(selection.w) + ' × ' + Math.round(selection.h);
            }
            if (cropRect) {
                info += ' · Crop pending — Enter applies, Esc cancels';
            }
            return (
                <div className="status-bar">
                    <div className="zoom-controls">
                        <button type="button" className="icon-btn" title="Zoom out (Ctrl+-)" onClick={zoomOut}><Icon name="zoomOut" size={15} /></button>
                        <span className="zoom-value" title="Current zoom">{Math.round(view.zoom * 100)}%</span>
                        <button type="button" className="icon-btn" title="Zoom in (Ctrl+=)" onClick={zoomIn}><Icon name="zoomIn" size={15} /></button>
                        <button type="button" className="text-btn" title="Fit on screen (Ctrl+0)" onClick={fitView}>Fit</button>
                        <button type="button" className="text-btn" title="Actual pixels (Ctrl+1)" onClick={setZoom100}>100%</button>
                    </div>
                    <div className="status-info">{info}</div>
                    <div className="status-coords"><span ref={coordsRef}>–, –</span></div>
                </div>
            );
        }

        function renderTopbar() {
            var doc = docRef.current;
            var canUndo = historyRef.current.index > 0;
            var canRedo = historyRef.current.index < historyRef.current.entries.length - 1;
            return (
                <header className="topbar">
                    <div className="brand">
                        <div className="brand-mark">N</div>
                        <span className="brand-name">Neng Photos</span>
                    </div>
                    {renderMenus()}
                    <div className="topbar-spacer" />
                    <div className="doc-pill" title="Current document">
                        <Icon name="image" size={14} />
                        <span className="doc-name">{doc.name}</span>
                        <span className="doc-dims">{doc.width} × {doc.height}</span>
                    </div>
                    <div className="top-actions">
                        <button type="button" className="icon-btn" title="Undo (Ctrl+Z)" onClick={undo} disabled={!canUndo}><Icon name="undo" size={17} /></button>
                        <button type="button" className="icon-btn" title="Redo (Ctrl+Shift+Z)" onClick={redo} disabled={!canRedo}><Icon name="redo" size={17} /></button>
                        <button type="button" className="btn small" title="Save project (Ctrl+S)" onClick={quickSave}><Icon name="save" size={14} /><span>Save</span></button>
                        <button type="button" className="btn small primary" title="Export the composite image as PNG" onClick={function () { exportImage('png'); }}><Icon name="download" size={14} /><span>Export</span></button>
                    </div>
                </header>
            );
        }

        // ---- Modals ---------------------------------------------------------------

        function renderModal() {
            if (!modal) {
                return null;
            }
            var doc = docRef.current;
            if (modal.type === 'new') {
                return (
                    <NewDocModal
                        defaults={{ width: doc.width, height: doc.height, secondary: settings.secondary }}
                        onCancel={function () { setModal(null); }}
                        onCreate={createNewDocument}
                    />
                );
            }
            if (modal.type === 'save') {
                return (
                    <SaveModal
                        defaultName={doc.name || 'Untitled'}
                        onCancel={function () { setModal(null); }}
                        onSave={saveProjectAs}
                    />
                );
            }
            if (modal.type === 'open') {
                return (
                    <OpenProjectModal
                        onCancel={function () { setModal(null); }}
                        onLoad={function (id) { return openProject(id); }}
                        onDelete={deleteProject}
                    />
                );
            }
            if (modal.type === 'resize') {
                return (
                    <ResizeModal
                        currentWidth={doc.width}
                        currentHeight={doc.height}
                        onCancel={function () { setModal(null); }}
                        onApply={applyResize}
                    />
                );
            }
            if (modal.type === 'adjust') {
                return (
                    <AdjustModal
                        values={adjustValues}
                        hasSelection={!!(adjustRef.current && adjustRef.current.selection)}
                        onChange={handleAdjustChange}
                        onApply={commitAdjustments}
                        onCancel={cancelAdjustments}
                    />
                );
            }
            if (modal.type === 'shortcuts') {
                return <ShortcutsModal onClose={function () { setModal(null); }} />;
            }
            return null;
        }

        // ---- Layout -----------------------------------------------------------------

        var doc = docRef.current;
        return (
            <div className="app">
                {renderTopbar()}
                {renderOptionsBar()}
                <div className="workspace">
                    {renderToolbar()}
                    <main className="center">
                        <div
                            className="viewport"
                            ref={viewportRef}
                            onDragOver={function (e) { e.preventDefault(); }}
                            onDrop={onViewportDrop}
                        >
                            <div
                                className="stage"
                                style={{
                                    left: view.panX,
                                    top: view.panY,
                                    width: doc.width * view.zoom,
                                    height: doc.height * view.zoom
                                }}
                            >
                                <canvas ref={compositeCanvasRef} className="composite-canvas" />
                                <canvas
                                    ref={overlayCanvasRef}
                                    className="overlay-canvas"
                                    style={{ cursor: cursorMode }}
                                    onPointerDown={onOverlayPointerDown}
                                    onPointerMove={onOverlayPointerMove}
                                    onPointerUp={onOverlayPointerUp}
                                    onPointerCancel={onOverlayPointerUp}
                                    onPointerLeave={onOverlayPointerLeave}
                                    onContextMenu={function (e) { e.preventDefault(); }}
                                />
                            </div>
                        </div>
                        {renderStatusBar()}
                    </main>
                    {renderSidebar()}
                </div>
                <input
                    ref={primaryInputRef}
                    type="color"
                    className="visually-hidden"
                    tabIndex={-1}
                    value={settings.primary}
                    onChange={function (e) { updateSetting('primary', e.target.value); }}
                />
                <input
                    ref={secondaryInputRef}
                    type="color"
                    className="visually-hidden"
                    tabIndex={-1}
                    value={settings.secondary}
                    onChange={function (e) { updateSetting('secondary', e.target.value); }}
                />
                <input
                    ref={openFileInputRef}
                    type="file"
                    accept="image/*"
                    className="visually-hidden"
                    tabIndex={-1}
                    onChange={handleOpenFileInput}
                />
                <input
                    ref={placeFileInputRef}
                    type="file"
                    accept="image/*"
                    className="visually-hidden"
                    tabIndex={-1}
                    onChange={handlePlaceFileInput}
                />
                {renderModal()}
                <ToastList toasts={toasts} />
            </div>
        );
    }

    ReactDOM.createRoot(document.getElementById('root')).render(<App />);
})();
