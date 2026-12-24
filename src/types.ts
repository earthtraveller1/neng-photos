export type ToolId =
    | 'move'
    | 'marquee'
    | 'brush'
    | 'eraser'
    | 'bucket'
    | 'gradient'
    | 'eyedropper'
    | 'rect'
    | 'ellipse'
    | 'line'
    | 'text'
    | 'crop'
    | 'hand'
    | 'zoom';

export type BlendMode = string;
export type LayerType = 'raster' | 'text';

export interface Point {
    x: number;
    y: number;
}

export interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
}

export interface TextSettings {
    content: string;
    x: number;
    y: number;
    fontSize: number;
    fontFamily: string;
    bold: boolean;
    italic: boolean;
    color: string;
}

export interface LayerText extends TextSettings {
    bounds?: Rect;
}

export interface Layer {
    id: string;
    name: string;
    visible: boolean;
    opacity: number;
    blendMode: BlendMode;
    type: LayerType;
    text: LayerText | null;
    rev: number;
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
}

export interface EditorDocument {
    name: string;
    width: number;
    height: number;
    layers: Layer[];
    activeLayerId: string | null;
    projectId: string | null;
    layerCounter: number;
}

export interface LayerOptions {
    id?: string;
    name?: string;
    visible?: boolean;
    opacity?: number;
    blendMode?: BlendMode;
    type?: LayerType;
    text?: LayerText | null;
    width?: number;
    height?: number;
}

export interface DocumentOptions {
    name?: string;
    width?: number;
    height?: number;
    background?: string;
}

export interface Settings {
    tool: ToolId;
    primary: string;
    secondary: string;
    brushSize: number;
    brushHardness: number;
    brushOpacity: number;
    eraserSize: number;
    eraserOpacity: number;
    bucketTolerance: number;
    gradientType: 'linear' | 'radial';
    gradientToSecondary: boolean;
    shapeFill: boolean;
    shapeStroke: boolean;
    shapeStrokeWidth: number;
    lineWidth: number;
    fontFamily: string;
    fontSize: number;
    bold: boolean;
    italic: boolean;
}

export interface AdjustValues {
    brightness: number;
    contrast: number;
    saturation: number;
    hue: number;
    blur: number;
}

export type AdjustKey = keyof AdjustValues;

export interface ViewState {
    zoom: number;
    panX: number;
    panY: number;
}

export interface Toast {
    id: number;
    message: string;
    kind: 'info' | 'success' | 'error';
}

export type ModalState =
    | { type: 'new' }
    | { type: 'save' }
    | { type: 'open' }
    | { type: 'resize' }
    | { type: 'adjust' }
    | { type: 'shortcuts' };

export interface RenameState {
    id: string;
    value: string;
}

export interface HistoryLayer {
    id: string;
    name: string;
    visible: boolean;
    opacity: number;
    blendMode: BlendMode;
    type: LayerType;
    text: LayerText | null;
    rev: number;
    pixels: ImageData;
}

export interface HistorySnapshot {
    width: number;
    height: number;
    activeLayerId: string | null;
    layers: HistoryLayer[];
    label?: string;
}

export interface HistoryState {
    entries: HistorySnapshot[];
    index: number;
}

export interface StrokeParams {
    size: number;
    hardness: number;
    opacity: number;
    erase: boolean;
    hex: string;
    rgb: string;
    clip: Rect | null;
}

export interface Gesture {
    type: 'stroke' | 'move' | 'pan' | 'marquee' | 'crop' | 'shape' | 'gradient' | 'eyedropper';
    layer?: Layer;
    params?: StrokeParams;
    last?: Point;
    start?: Point;
    orig?: ImageData;
    dx?: number;
    dy?: number;
    changed?: boolean;
    currentRect?: Rect | null;
    clip?: Rect | null;
    shape?: 'rect' | 'ellipse' | 'line';
    startClientX?: number;
    startClientY?: number;
    startPanX?: number;
    startPanY?: number;
}

export interface AdjustSession {
    layer: Layer;
    wasText: boolean;
    origFull: ImageData;
    values: AdjustValues;
    selection: Rect | null;
    finalData: ImageData | null;
}

export interface TextSession {
    active: boolean;
    layerId: string;
    pushed: boolean;
}

export interface OpacityGesture {
    lastPushAt: number;
}

export interface PointerState {
    x: number;
    y: number;
    inside: boolean;
}

export interface ShortcutActions {
    undo: () => void;
    redo: () => void;
    refreshCursor: () => void;
    setTool: (tool: ToolId) => void;
    adjustBrushSize: (direction: number) => void;
    swapColors: () => void;
    resetColors: () => void;
    nudge: (key: string, amount: number) => void;
    quickSave: () => void;
    openSaveModal: () => void;
    openNewModal: () => void;
    openFileDialog: () => void;
    openShortcuts: () => void;
    addLayer: () => void;
    duplicateLayer: () => void;
    mergeDown: () => void;
    clearSelection: () => void;
    selectAll: () => void;
    applyPixelFilter: (kind: PixelFilterKind) => void;
    openAdjustments: () => void;
    fitView: () => void;
    setZoom100: () => void;
    zoomIn: () => void;
    zoomOut: () => void;
    fillWithPrimary: () => void;
    clearPixels: () => void;
    confirmCrop: () => void;
    escape: (e?: KeyboardEvent) => void;
}

export type PixelFilterKind = 'invert' | 'grayscale' | 'sepia';

export type TransformKind = 'flip-h' | 'flip-v' | 'rotate-cw' | 'rotate-ccw' | 'rotate-180';

export interface SerializedLayer {
    id: string;
    name: string;
    visible: boolean;
    opacity: number;
    blendMode: BlendMode;
    type: LayerType;
    dataUrl: string;
    text: TextSettings | null;
}

export interface SerializedDocument {
    name: string;
    width: number;
    height: number;
    activeLayerId: string | null;
    thumbnail: string;
    layers: SerializedLayer[];
}

export interface ProjectMeta {
    id: string;
    name: string;
    width: number;
    height: number;
    layerCount: number;
    createdAt: string;
    updatedAt: string;
    thumbnail: string;
}

export interface ProjectRecord extends ProjectMeta {
    document: SerializedDocument;
}

export interface ProjectPayload {
    id?: string;
    name: string;
    document: SerializedDocument;
}

export interface NewDocumentOptions {
    name: string;
    width: number;
    height: number;
    background: string;
}

export interface ToolMeta {
    id: ToolId;
    label: string;
    shortcut: string;
    icon: string;
    hint: string;
}

export interface OptionsBarProps {
    settings: Settings;
    selection: Rect | null;
    cropRect: Rect | null;
    activeLayer: Layer | null;
    activeText: LayerText | null;
    textSessionTick: number;
    updateSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
    selectAll: () => void;
    clearSelectionAction: () => void;
    clearPixels: () => void;
    confirmCrop: () => void;
    cancelCrop: () => void;
    cropToSelection: () => void;
    zoomIn: () => void;
    zoomOut: () => void;
    fitView: () => void;
    setZoom100: () => void;
    changeTextStyle: (patch: Partial<TextSettings>) => void;
    textInputRef: React.RefObject<HTMLTextAreaElement | null>;
    handleTextFocus: () => void;
    handleTextBlur: () => void;
    handleTextContentChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
}
