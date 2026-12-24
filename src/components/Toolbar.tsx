import { Fragment } from 'react';
import type { Editor } from '../editor/Editor';
import { TOOL_BY_ID, TOOL_GROUPS } from '../lib/constants';
import { Icon } from './Icon';

interface ToolbarProps {
    editor: Editor;
}

export function Toolbar({ editor }: ToolbarProps) {
    const settings = editor.settings;
    return (
        <aside className="toolbar">
            {TOOL_GROUPS.map((group, gi) => (
                <Fragment key={gi}>
                    {group.map((id) => {
                        const tool = TOOL_BY_ID[id];
                        return (
                            <button
                                key={id}
                                type="button"
                                className={'tool-btn' + (settings.tool === id ? ' active' : '')}
                                title={tool.label + ' (' + tool.shortcut + ')'}
                                onClick={() => { editor.setTool(id); }}
                            >
                                <Icon name={tool.icon} size={19} />
                            </button>
                        );
                    })}
                    {gi < TOOL_GROUPS.length - 1 ? <div className="toolbar-sep" /> : null}
                </Fragment>
            ))}
            <div className="toolbar-spacer" />
            <div className="swatches">
                <button type="button" className="swatch-secondary" style={{ background: settings.secondary }} title="Background color — click to change" onClick={() => { if (editor.secondaryInputRef.current) { editor.secondaryInputRef.current.click(); } }} />
                <button type="button" className="swatch-primary" style={{ background: settings.primary }} title="Foreground color — click to change" onClick={() => { if (editor.primaryInputRef.current) { editor.primaryInputRef.current.click(); } }} />
                <button type="button" className="swatch-swap" title="Swap colors (X)" onClick={editor.swapColors}><Icon name="swap" size={12} /></button>
                <button type="button" className="swatch-reset" title="Reset to black / white (D)" onClick={editor.resetColors}><span className="mini-sw primary" /><span className="mini-sw secondary" /></button>
            </div>
        </aside>
    );
}
