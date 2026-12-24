import type { Editor } from '../editor/Editor';
import { clampRectToDoc } from '../lib/pure';
import { Icon } from './Icon';
import { MenuBar } from './MenuBar';
import type { MenuDef } from './MenuBar';

interface TopBarProps {
    editor: Editor;
}

export function TopBar({ editor }: TopBarProps) {
    const doc = editor.doc;
    const active = editor.getActiveLayer();
    const activeIdx = editor.activeLayerIndex();
    const hasSelection = !!editor.selection;
    const hasCrop = !!editor.cropRect;
    const canUndo = editor.history.index > 0;
    const canRedo = editor.history.index < editor.history.entries.length - 1;

    const menus: MenuDef[] = [
        {
            label: 'File',
            items: [
                { label: 'New…', shortcut: 'Ctrl+N', action: () => { editor.setModal({ type: 'new' }); } },
                { label: 'Open Image…', shortcut: 'Ctrl+O', action: editor.triggerOpenFile },
                { label: 'Place Image…', action: editor.triggerPlaceFile },
                { divider: true },
                { label: 'Save Project', shortcut: 'Ctrl+S', action: editor.quickSave },
                { label: 'Save Project As…', shortcut: 'Ctrl+Shift+S', action: () => { editor.setModal({ type: 'save' }); } },
                { label: 'Open Project…', action: () => { editor.setModal({ type: 'open' }); } },
                { divider: true },
                { label: 'Export PNG', action: () => { editor.exportImage('png'); } },
                { label: 'Export JPEG', action: () => { editor.exportImage('jpeg'); } }
            ]
        },
        {
            label: 'Edit',
            items: [
                { label: 'Undo', shortcut: 'Ctrl+Z', action: editor.undo, disabled: !canUndo },
                { label: 'Redo', shortcut: 'Ctrl+Shift+Z', action: editor.redo, disabled: !canRedo },
                { divider: true },
                { label: 'Fill with Primary Color', shortcut: 'Alt+Backspace', action: editor.fillWithPrimary, disabled: !active },
                { label: 'Clear', shortcut: 'Delete', action: editor.clearPixels, disabled: !active },
                { divider: true },
                { label: 'Select All', shortcut: 'Ctrl+A', action: editor.selectAll },
                { label: 'Deselect', shortcut: 'Ctrl+D', action: editor.clearSelectionAction, disabled: !hasSelection },
                {
                    label: 'Crop to Selection',
                    action: () => {
                        if (editor.selection) {
                            editor.applyCropRect(clampRectToDoc(editor.selection, editor.doc.width, editor.doc.height));
                        }
                    },
                    disabled: !hasSelection
                }
            ]
        },
        {
            label: 'Image',
            items: [
                { label: 'Adjustments…', shortcut: 'Ctrl+U', action: editor.openAdjustments, disabled: !active },
                { label: 'Invert', shortcut: 'Ctrl+I', action: () => { editor.applyPixelFilter('invert'); }, disabled: !active },
                { label: 'Grayscale', action: () => { editor.applyPixelFilter('grayscale'); }, disabled: !active },
                { label: 'Sepia', action: () => { editor.applyPixelFilter('sepia'); }, disabled: !active },
                { divider: true },
                { label: 'Image Size…', action: () => { editor.setModal({ type: 'resize' }); } },
                { divider: true },
                { label: 'Apply Crop', shortcut: 'Enter', action: editor.confirmCrop, disabled: !hasCrop },
                { label: 'Cancel Crop', shortcut: 'Esc', action: editor.cancelCrop, disabled: !hasCrop }
            ]
        },
        {
            label: 'Layer',
            items: [
                { label: 'New Layer', shortcut: 'Ctrl+Shift+N', action: editor.addLayer },
                { label: 'Duplicate Layer', shortcut: 'Ctrl+J', action: editor.duplicateLayer, disabled: !active },
                { label: 'Delete Layer', action: editor.deleteLayer, disabled: doc.layers.length <= 1 },
                { divider: true },
                { label: 'Bring Forward', action: () => { editor.moveLayer(1); }, disabled: activeIdx < 0 || activeIdx >= doc.layers.length - 1 },
                { label: 'Send Backward', action: () => { editor.moveLayer(-1); }, disabled: activeIdx <= 0 },
                { divider: true },
                { label: 'Merge Down', shortcut: 'Ctrl+E', action: editor.mergeDown, disabled: activeIdx <= 0 },
                { label: 'Flatten Image', action: editor.flattenImage },
                { divider: true },
                { label: 'Flip Horizontal', action: () => { editor.transformLayer('flip-h'); }, disabled: !active },
                { label: 'Flip Vertical', action: () => { editor.transformLayer('flip-v'); }, disabled: !active },
                { label: 'Rotate 90° Clockwise', action: () => { editor.transformLayer('rotate-cw'); }, disabled: !active },
                { label: 'Rotate 90° Counter-Clockwise', action: () => { editor.transformLayer('rotate-ccw'); }, disabled: !active },
                { label: 'Rotate 180°', action: () => { editor.transformLayer('rotate-180'); }, disabled: !active }
            ]
        },
        {
            label: 'View',
            items: [
                { label: 'Zoom In', shortcut: 'Ctrl+=', action: editor.zoomIn },
                { label: 'Zoom Out', shortcut: 'Ctrl+-', action: editor.zoomOut },
                { label: 'Fit on Screen', shortcut: 'Ctrl+0', action: editor.fitView },
                { label: 'Actual Pixels (100%)', shortcut: 'Ctrl+1', action: editor.setZoom100 }
            ]
        },
        {
            label: 'Help',
            items: [
                { label: 'Keyboard Shortcuts', action: () => { editor.setModal({ type: 'shortcuts' }); } },
                { label: 'About Neng Photos', action: () => { editor.setModal({ type: 'shortcuts' }); } }
            ]
        }
    ];

    return (
        <header className="topbar">
            <div className="brand">
                <div className="brand-mark">N</div>
                <span className="brand-name">Neng Photos</span>
            </div>
            <MenuBar menus={menus} />
            <div className="topbar-spacer" />
            <div className="doc-pill" title="Current document">
                <Icon name="image" size={14} />
                <span className="doc-name">{doc.name}</span>
                <span className="doc-dims">{doc.width} × {doc.height}</span>
            </div>
            <div className="top-actions">
                <button type="button" className="icon-btn" title="Undo (Ctrl+Z)" onClick={editor.undo} disabled={!canUndo}><Icon name="undo" size={17} /></button>
                <button type="button" className="icon-btn" title="Redo (Ctrl+Shift+Z)" onClick={editor.redo} disabled={!canRedo}><Icon name="redo" size={17} /></button>
                <button type="button" className="btn small" title="Save project (Ctrl+S)" onClick={editor.quickSave}><Icon name="save" size={14} /><span>Save</span></button>
                <button type="button" className="btn small primary" title="Export the composite image as PNG" onClick={() => { editor.exportImage('png'); }}><Icon name="download" size={14} /><span>Export</span></button>
            </div>
        </header>
    );
}
