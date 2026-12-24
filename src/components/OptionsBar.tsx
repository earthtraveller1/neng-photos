import type { ReactNode } from 'react';
import type { Editor } from '../editor/Editor';
import { FONT_FAMILIES, TOOL_BY_ID } from '../lib/constants';
import { clamp } from '../lib/pure';
import { Icon } from './Icon';
import { RangeControl } from './RangeControl';

interface OptionsBarProps {
    editor: Editor;
}

export function OptionsBar({ editor }: OptionsBarProps) {
    const s = editor.settings;
    const tool = s.tool;
    const meta = TOOL_BY_ID[tool];
    const active = editor.getActiveLayer();
    const activeText = active && active.type === 'text' && active.text ? active.text : null;
    const selection = editor.selection;
    const cropRect = editor.cropRect;
    let controls: ReactNode = null;

    if (tool === 'brush' || tool === 'eraser') {
        const sizeKey = tool === 'eraser' ? 'eraserSize' : 'brushSize';
        const opacityKey = tool === 'eraser' ? 'eraserOpacity' : 'brushOpacity';
        controls = (
            <>
                <RangeControl label="Size" value={s[sizeKey]} min={1} max={400} unit="px" onChange={(v) => { editor.updateSetting(sizeKey, v); }} />
                {tool === 'brush' ? (
                    <RangeControl label="Hardness" value={s.brushHardness} min={0} max={100} unit="%" onChange={(v) => { editor.updateSetting('brushHardness', v); }} />
                ) : null}
                <RangeControl label="Opacity" value={s[opacityKey]} min={1} max={100} unit="%" onChange={(v) => { editor.updateSetting(opacityKey, v); }} />
                <div className="opt-group">
                    <span className="opt-label">Color</span>
                    <span className="bg-choice" style={{ background: s.primary }} />
                </div>
            </>
        );
    } else if (tool === 'bucket') {
        controls = (
            <>
                <RangeControl label="Tolerance" value={s.bucketTolerance} min={0} max={255} onChange={(v) => { editor.updateSetting('bucketTolerance', v); }} />
                <div className="opt-group">
                    <span className="opt-label">Color</span>
                    <span className="bg-choice" style={{ background: s.primary }} />
                </div>
            </>
        );
    } else if (tool === 'gradient') {
        controls = (
            <>
                <div className="opt-group">
                    <span className="opt-label">Type</span>
                    <select className="select" value={s.gradientType} onChange={(e) => { editor.updateSetting('gradientType', e.target.value as 'linear' | 'radial'); }}>
                        <option value="linear">Linear</option>
                        <option value="radial">Radial</option>
                    </select>
                </div>
                <div className="opt-group">
                    <span className="opt-label">Fade to</span>
                    <select className="select" value={s.gradientToSecondary ? 'secondary' : 'transparent'} onChange={(e) => { editor.updateSetting('gradientToSecondary', e.target.value === 'secondary'); }}>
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
            </>
        );
    } else if (tool === 'rect' || tool === 'ellipse') {
        controls = (
            <>
                <label className="check-label">
                    <input type="checkbox" checked={s.shapeFill} onChange={(e) => { editor.updateSetting('shapeFill', e.target.checked); }} />
                    Fill
                </label>
                <label className="check-label">
                    <input type="checkbox" checked={s.shapeStroke} onChange={(e) => { editor.updateSetting('shapeStroke', e.target.checked); }} />
                    Stroke
                </label>
                <RangeControl label="Width" value={s.shapeStrokeWidth} min={1} max={100} unit="px" onChange={(v) => { editor.updateSetting('shapeStrokeWidth', v); }} />
                <div className="opt-group">
                    <span className="opt-label">Fill</span>
                    <span className="bg-choice" style={{ background: s.primary }} title="Fill uses the primary color" />
                    <span className="opt-label">Stroke</span>
                    <span className="bg-choice" style={{ background: s.secondary }} title="Stroke uses the background color" />
                </div>
            </>
        );
    } else if (tool === 'line') {
        controls = <RangeControl label="Width" value={s.lineWidth} min={1} max={100} unit="px" onChange={(v) => { editor.updateSetting('lineWidth', v); }} />;
    } else if (tool === 'marquee') {
        controls = (
            <>
                <button type="button" className="btn small" onClick={editor.selectAll}>Select All</button>
                <button type="button" className="btn small" onClick={editor.clearSelectionAction} disabled={!selection}>Deselect</button>
                <button type="button" className="btn small" onClick={editor.clearPixels} disabled={!active}>Clear Area</button>
                {selection ? <span className="opt-value">{Math.round(selection.w)} × {Math.round(selection.h)} px</span> : null}
            </>
        );
    } else if (tool === 'crop') {
        controls = (
            <>
                <button type="button" className="btn small primary" onClick={editor.confirmCrop} disabled={!cropRect}>Apply Crop</button>
                <button type="button" className="btn small" onClick={editor.cancelCrop} disabled={!cropRect}>Cancel</button>
                <button type="button" className="btn small" onClick={() => { if (editor.selection) { editor.applyCropRect(editor.selection); } }} disabled={!selection}>Crop to Selection</button>
                {cropRect ? <span className="opt-value">{Math.round(cropRect.w)} × {Math.round(cropRect.h)} px</span> : null}
            </>
        );
    } else if (tool === 'zoom') {
        controls = (
            <>
                <button type="button" className="btn small" onClick={editor.zoomIn}>Zoom In</button>
                <button type="button" className="btn small" onClick={editor.zoomOut}>Zoom Out</button>
                <button type="button" className="btn small" onClick={editor.fitView}>Fit</button>
                <button type="button" className="btn small" onClick={editor.setZoom100}>100%</button>
            </>
        );
    } else if (tool === 'text') {
        const styleTarget = activeText || s;
        const textColor = activeText ? activeText.color : s.primary;
        controls = (
            <>
                <div className="opt-group">
                    <span className="opt-label">Font</span>
                    <select className="select" value={styleTarget.fontFamily} onChange={(e) => { editor.changeTextStyle({ fontFamily: e.target.value }); }}>
                        {FONT_FAMILIES.map((f) => (
                            <option key={f.value} value={f.value}>{f.label}</option>
                        ))}
                    </select>
                </div>
                <RangeControl label="Size" value={clamp(Math.round(styleTarget.fontSize), 6, 400)} min={6} max={400} unit="px" onChange={(v) => { editor.changeTextStyle({ fontSize: v }); }} />
                <button type="button" className={'toggle-btn' + (styleTarget.bold ? ' on' : '')} title="Bold" onClick={() => { editor.changeTextStyle({ bold: !styleTarget.bold }); }}>B</button>
                <button type="button" className={'toggle-btn' + (styleTarget.italic ? ' on' : '')} title="Italic" style={{ fontStyle: 'italic', fontFamily: 'Georgia, serif' }} onClick={() => { editor.changeTextStyle({ italic: !styleTarget.italic }); }}>I</button>
                <input type="color" value={textColor} title="Text color" onChange={(e) => { editor.changeTextStyle({ color: e.target.value }); }} />
                <textarea
                    ref={editor.textInputRef}
                    className="text-content-input"
                    placeholder={activeText ? 'Edit text…' : 'Click the canvas to add text'}
                    disabled={!activeText}
                    rows={2}
                    value={activeText ? activeText.content : ''}
                    onFocus={editor.handleTextFocus}
                    onBlur={editor.handleTextBlur}
                    onChange={editor.handleTextContentChange}
                    spellCheck={false}
                />
            </>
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
