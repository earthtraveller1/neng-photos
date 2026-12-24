import type { Editor } from '../editor/Editor';
import { Icon } from './Icon';

interface StatusBarProps {
    editor: Editor;
}

export function StatusBar({ editor }: StatusBarProps) {
    const doc = editor.doc;
    let info = doc.width + ' × ' + doc.height + ' px';
    if (editor.selection) {
        info += ' · Selection ' + Math.round(editor.selection.w) + ' × ' + Math.round(editor.selection.h);
    }
    if (editor.cropRect) {
        info += ' · Crop pending — Enter applies, Esc cancels';
    }
    return (
        <div className="status-bar">
            <div className="zoom-controls">
                <button type="button" className="icon-btn" title="Zoom out (Ctrl+-)" onClick={editor.zoomOut}><Icon name="zoomOut" size={15} /></button>
                <span className="zoom-value" title="Current zoom">{Math.round(editor.view.zoom * 100)}%</span>
                <button type="button" className="icon-btn" title="Zoom in (Ctrl+=)" onClick={editor.zoomIn}><Icon name="zoomIn" size={15} /></button>
                <button type="button" className="text-btn" title="Fit on screen (Ctrl+0)" onClick={editor.fitView}>Fit</button>
                <button type="button" className="text-btn" title="Actual pixels (Ctrl+1)" onClick={editor.setZoom100}>100%</button>
            </div>
            <div className="status-info">{info}</div>
            <div className="status-coords"><span ref={editor.coordsRef}>–, –</span></div>
        </div>
    );
}
