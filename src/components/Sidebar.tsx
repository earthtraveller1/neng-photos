import type { Editor } from '../editor/Editor';
import { BLEND_MODES } from '../lib/constants';
import { Icon } from './Icon';
import { LayerThumb } from './LayerThumb';

interface SidebarProps {
    editor: Editor;
}

export function Sidebar({ editor }: SidebarProps) {
    const doc = editor.doc;
    const active = editor.getActiveLayer();
    const activeIdx = editor.activeLayerIndex();
    const ordered = doc.layers.slice().reverse();
    const canMoveUp = activeIdx >= 0 && activeIdx < doc.layers.length - 1;
    const canMoveDown = activeIdx > 0;
    const renaming = editor.renaming;
    const selection = editor.selection;

    return (
        <aside className="sidebar">
            <section className="panel">
                <div className="panel-header">
                    <span className="panel-title">Layers</span>
                    <span className="panel-badge">{doc.layers.length}</span>
                </div>
                <div className="layer-controls">
                    <select className="select-sm" value={active ? active.blendMode : 'source-over'} disabled={!active} onChange={(e) => { editor.handleBlendChange(e.target.value); }} title="Blend mode">
                        {BLEND_MODES.map((mode) => (
                            <option key={mode.value} value={mode.value}>{mode.label}</option>
                        ))}
                    </select>
                    <div className="opacity-control">
                        <span className="label-sm">Opacity</span>
                        <input
                            type="range"
                            min="0"
                            max="100"
                            value={active ? Math.round(active.opacity * 100) : 100}
                            disabled={!active}
                            onPointerDown={editor.handleOpacityPointerDown}
                            onPointerUp={editor.handleOpacityPointerUp}
                            onPointerCancel={editor.handleOpacityPointerUp}
                            onKeyDown={editor.handleOpacityPointerDown}
                            onKeyUp={editor.handleOpacityPointerUp}
                            onBlur={editor.handleOpacityPointerUp}
                            onChange={editor.handleOpacityChange}
                        />
                        <span className="value-sm">{active ? Math.round(active.opacity * 100) + '%' : '–'}</span>
                    </div>
                </div>
                <div className="layer-list">
                    {ordered.map((layer) => {
                        const isActive = layer.id === doc.activeLayerId;
                        const isRenaming = !!renaming && renaming.id === layer.id;
                        return (
                            <div
                                key={layer.id}
                                className={'layer-row' + (isActive ? ' active' : '') + (!layer.visible ? ' hidden-layer' : '')}
                                onClick={() => { if (!isRenaming) { editor.selectLayer(layer.id); } }}
                            >
                                <button
                                    type="button"
                                    className="icon-btn eye"
                                    title={layer.visible ? 'Hide layer' : 'Show layer'}
                                    onClick={(e) => { e.stopPropagation(); editor.toggleVisibility(layer.id); }}
                                >
                                    <Icon name={layer.visible ? 'eye' : 'eyeOff'} size={16} />
                                </button>
                                <div className="layer-thumb-wrap">
                                    <LayerThumb layer={layer} docWidth={doc.width} docHeight={doc.height} tick={editor.revision} />
                                </div>
                                <div className="layer-info">
                                    {isRenaming ? (
                                        <input
                                            className="rename-input"
                                            autoFocus
                                            value={renaming.value}
                                            maxLength={80}
                                            onClick={(e) => { e.stopPropagation(); }}
                                            onChange={(e) => { editor.setRenaming({ id: layer.id, value: e.target.value }); }}
                                            onBlur={editor.commitRename}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    e.currentTarget.blur();
                                                } else if (e.key === 'Escape') {
                                                    editor.renameCancel = true;
                                                    e.currentTarget.blur();
                                                }
                                            }}
                                        />
                                    ) : (
                                        <span
                                            className="layer-name"
                                            title="Double-click to rename"
                                            onDoubleClick={(e) => {
                                                e.stopPropagation();
                                                editor.selectLayer(layer.id);
                                                editor.renameCancel = false;
                                                editor.setRenaming({ id: layer.id, value: layer.name });
                                            }}
                                        >
                                            {layer.name}
                                        </span>
                                    )}
                                    <span className="layer-meta">
                                        {(layer.type === 'text' ? 'T · ' : '') + Math.round(layer.opacity * 100) + '%' + (layer.blendMode !== 'source-over' ? ' · ' + editor.blendLabelFor(layer.blendMode) : '')}
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
                <div className="layer-actions">
                    <button type="button" className="icon-btn" title="New layer (Ctrl+Shift+N)" onClick={editor.addLayer}><Icon name="plus" size={17} /></button>
                    <button type="button" className="icon-btn" title="Duplicate layer (Ctrl+J)" onClick={editor.duplicateLayer} disabled={!active}><Icon name="duplicate" size={16} /></button>
                    <button type="button" className="icon-btn" title="Move layer up" onClick={() => { editor.moveLayer(1); }} disabled={!canMoveUp}><Icon name="up" size={16} /></button>
                    <button type="button" className="icon-btn" title="Move layer down" onClick={() => { editor.moveLayer(-1); }} disabled={!canMoveDown}><Icon name="down" size={16} /></button>
                    <span className="spacer" />
                    <button type="button" className="icon-btn" title="Merge down (Ctrl+E)" onClick={editor.mergeDown} disabled={activeIdx <= 0}><Icon name="mergeDown" size={16} /></button>
                    <button type="button" className="icon-btn danger" title={doc.layers.length <= 1 ? 'Cannot delete the only layer' : 'Delete layer'} onClick={editor.deleteLayer} disabled={doc.layers.length <= 1}><Icon name="trash" size={16} /></button>
                </div>
            </section>
            <section className="panel">
                <div className="panel-header">
                    <span className="panel-title">Adjust &amp; Transform</span>
                </div>
                <div className="quick-grid">
                    <button type="button" className="quick-btn wide" onClick={editor.openAdjustments} disabled={!active}><Icon name="sliders" size={15} /><span>Adjustments…</span></button>
                    <button type="button" className="quick-btn" onClick={() => { editor.applyPixelFilter('invert'); }} disabled={!active}><Icon name="invert" size={15} /><span>Invert</span></button>
                    <button type="button" className="quick-btn" onClick={() => { editor.applyPixelFilter('grayscale'); }} disabled={!active}><Icon name="image" size={15} /><span>Grayscale</span></button>
                    <button type="button" className="quick-btn" onClick={() => { editor.applyPixelFilter('sepia'); }} disabled={!active}><Icon name="image" size={15} /><span>Sepia</span></button>
                    <button type="button" className="quick-btn" onClick={() => { editor.setModal({ type: 'resize' }); }}><Icon name="resize" size={15} /><span>Image Size…</span></button>
                    <button type="button" className="quick-btn" onClick={() => { editor.transformLayer('flip-h'); }} disabled={!active}><Icon name="flipH" size={15} /><span>Flip H</span></button>
                    <button type="button" className="quick-btn" onClick={() => { editor.transformLayer('flip-v'); }} disabled={!active}><Icon name="flipV" size={15} /><span>Flip V</span></button>
                    <button type="button" className="quick-btn" onClick={() => { editor.transformLayer('rotate-ccw'); }} disabled={!active}><Icon name="rotateCcw" size={15} /><span>Rotate CCW</span></button>
                    <button type="button" className="quick-btn" onClick={() => { editor.transformLayer('rotate-cw'); }} disabled={!active}><Icon name="rotateCw" size={15} /><span>Rotate CW</span></button>
                    <button type="button" className="quick-btn wide" onClick={() => { editor.transformLayer('rotate-180'); }} disabled={!active}><Icon name="rotateCw" size={15} /><span>Rotate 180°</span></button>
                </div>
                <p className="panel-note">
                    Filters and transforms apply to the active layer{selection ? '; filters stay inside the active selection' : ''}. Double-click a layer name to rename it.
                </p>
            </section>
        </aside>
    );
}
