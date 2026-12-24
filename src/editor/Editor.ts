import type * as React from 'react';
import type {
    AdjustKey,
    AdjustSession,
    AdjustValues,
    EditorDocument,
    Gesture,
    HistorySnapshot,
    HistoryState,
    Layer,
    LayerText,
    ModalState,
    OpacityGesture,
    PixelFilterKind,
    Point,
    PointerState,
    ProjectMeta,
    Rect,
    RenameState,
    SerializedDocument,
    Settings,
    StrokeParams,
    TextSession,
    TextSettings,
    Toast,
    ToolId,
    TransformKind,
    ViewState
} from '../types';

export interface Editor {
    // ---- Reactive / mutable state ----------------------------------------
    notify: () => void;
    revision: number;
    doc: EditorDocument;
    history: HistoryState;
    settings: Settings;
    view: ViewState;
    selection: Rect | null;
    cropRect: Rect | null;
    modal: ModalState | null;
    toasts: Toast[];
    adjustValues: AdjustValues;
    renaming: RenameState | null;
    renameCancel: boolean;
    cursorMode: string;
    textFocusTick: number;

    // ---- Element refs ------------------------------------------------------
    compositeCanvasRef: { current: HTMLCanvasElement | null };
    overlayCanvasRef: { current: HTMLCanvasElement | null };
    viewportRef: { current: HTMLDivElement | null };
    coordsRef: { current: HTMLSpanElement | null };
    textInputRef: { current: HTMLTextAreaElement | null };
    primaryInputRef: { current: HTMLInputElement | null };
    secondaryInputRef: { current: HTMLInputElement | null };
    openFileInputRef: { current: HTMLInputElement | null };
    placeFileInputRef: { current: HTMLInputElement | null };

    // ---- Interaction refs --------------------------------------------------
    adjustSession: AdjustSession | null;
    gesture: Gesture | null;
    previewRect: Rect | null;
    pointer: PointerState;
    space: boolean;
    ants: number;
    textSession: TextSession | null;
    opacityGesture: OpacityGesture | null;
    raf: number;
    overlayRaf: number;
    toastCounter: number;

    // ---- Runtime basics ----------------------------------------------------
    bump(): void;
    toast(message: string, kind?: Toast['kind']): void;
    updateSetting<K extends keyof Settings>(key: K, value: Settings[K]): void;
    applySettings(next: Settings): void;
    setSelectionBoth(rect: Rect | null): void;
    setCropBoth(rect: Rect | null): void;
    selectAll(): void;
    clearSelectionAction(): void;
    setModal(modal: ModalState | null): void;
    setRenaming(value: RenameState | null): void;
    setAdjustValues(values: AdjustValues): void;
    setCursorMode(mode: string): void;
    incrementTextFocus(): void;
    addToastItem(item: Toast): void;
    removeToastItem(id: number): void;
    getActiveLayer(): Layer | null;
    activeLayerIndex(): number;
    insertLayerAboveActive(layer: Layer, doc: EditorDocument): void;
    blendLabelFor(mode: string): string;
    setTool(tool: ToolId): void;
    swapColors(): void;
    resetColors(): void;
    adjustBrushSize(direction: number): void;

    // ---- History -----------------------------------------------------------
    snapshotDoc(prev: HistorySnapshot | null): HistorySnapshot;
    pushHistory(label?: string): void;
    replaceTopHistory(label?: string): void;
    resetHistory(label?: string): void;
    restoreSnapshot(snap: HistorySnapshot): void;
    undo(): void;
    redo(): void;

    // ---- Layers ------------------------------------------------------------
    selectLayer(id: string): void;
    addLayer(): void;
    duplicateLayer(): void;
    deleteLayer(): void;
    moveLayer(direction: number): void;
    renameLayer(id: string, name: string): void;
    commitRename(): void;
    toggleVisibility(id: string): void;
    handleBlendChange(value: string): void;
    handleOpacityPointerDown(): void;
    handleOpacityChange(e: { target: { value: string | number } }): void;
    handleOpacityPointerUp(): void;
    requirePaintableLayer(): Layer | null;
    mergeDown(): void;
    flattenImage(): void;
    transformLayer(kind: TransformKind): void;

    // ---- Rendering ---------------------------------------------------------
    renderCompositeNow(): void;
    drawOverlayNow(): void;
    requestRender(): void;
    requestOverlay(): void;

    // ---- View / pointer helpers -------------------------------------------
    setViewBoth(next: ViewState): void;
    fitView(): void;
    zoomAtClient(clientX: number, clientY: number, nextZoom: number): void;
    zoomBy(factor: number): void;
    zoomIn(): void;
    zoomOut(): void;
    setZoom100(): void;
    getDocPoint(e: { clientX: number; clientY: number }): Point;
    clampPoint(pt: Point): Point;
    insideDoc(pt: Point): boolean;
    isOverCanvas(e: { clientX: number; clientY: number }): boolean;
    computeCursor(): string;
    refreshCursor(): void;

    // ---- Painting & gestures ----------------------------------------------
    startStroke(layer: Layer, pt: Point): void;
    startMove(layer: Layer, pt: Point): void;
    startPan(e: React.PointerEvent<HTMLCanvasElement>): void;
    sampleColorAt(pt: Point): void;
    applyBucket(pt: Point): void;
    updateGestureFromEvent(e: React.PointerEvent<HTMLCanvasElement>): void;
    onOverlayPointerDown(e: React.PointerEvent<HTMLCanvasElement>): void;
    onOverlayPointerMove(e: React.PointerEvent<HTMLCanvasElement>): void;
    finishGesture(): void;
    onOverlayPointerUp(e: React.PointerEvent<HTMLCanvasElement>): void;
    onOverlayPointerLeave(): void;

    // ---- Text & edit actions ----------------------------------------------
    findTextLayerAt(pt: Point): Layer | null;
    createTextLayerAt(pt: Point): void;
    handleTextFocus(): void;
    handleTextBlur(): void;
    handleTextContentChange(e: React.ChangeEvent<HTMLTextAreaElement>): void;
    changeTextStyle(patch: Partial<TextSettings> & { color?: string }): void;
    clearPixels(): void;
    fillWithPrimary(): void;
    nudge(key: string, amount: number): void;

    // ---- Image operations --------------------------------------------------
    applyCropRect(rect?: Rect | null): void;
    confirmCrop(): void;
    cancelCrop(): void;
    applyResize(newW: number, newH: number): void;
    applyPixelFilter(kind: PixelFilterKind): void;
    openAdjustments(): void;
    handleAdjustChange(key: AdjustKey, value: number): void;
    cancelAdjustments(): void;
    commitAdjustments(): void;

    // ---- Documents, files & projects --------------------------------------
    loadDocumentAsCurrent(doc: EditorDocument, historyLabel: string): void;
    createNewDocument(opts: { name: string; width: number; height: number; background: string }): void;
    openImageFile(file: File): Promise<void>;
    placeImageFile(file: File): Promise<void>;
    handleOpenFileInput(e: React.ChangeEvent<HTMLInputElement>): void;
    handlePlaceFileInput(e: React.ChangeEvent<HTMLInputElement>): void;
    triggerOpenFile(): void;
    triggerPlaceFile(): void;
    onViewportDrop(e: React.DragEvent<HTMLDivElement>): void;
    makeThumbnail(doc: EditorDocument): string;
    serializeDocument(doc: EditorDocument, name: string): SerializedDocument;
    saveProjectAs(name: string): Promise<boolean>;
    quickSave(): void;
    openProject(id: string): Promise<boolean>;
    deleteProject(id: string): Promise<boolean>;
    exportImage(format: 'png' | 'jpeg'): void;

    // ---- Keyboard & escape -------------------------------------------------
    handleEscape(e?: KeyboardEvent): void;
    handleKeyDown(e: KeyboardEvent): void;
    handleKeyUp(e: KeyboardEvent): void;
    handleWindowBlur(): void;
}

export interface ProjectListResponse {
    projects: ProjectMeta[];
    error?: string;
}

export type { StrokeParams, LayerText, Toast };
