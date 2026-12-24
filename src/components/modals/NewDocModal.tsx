import { useState } from 'react';
import { Modal } from '../Modal';
import { MAX_DIMENSION } from '../../lib/pure';

interface NewDocDefaults {
    width: number;
    height: number;
    secondary: string;
}

interface NewDocModalProps {
    defaults: NewDocDefaults;
    onCancel: () => void;
    onCreate: (opts: { name: string; width: number; height: number; background: string }) => void;
}

export function NewDocModal({ defaults, onCancel, onCreate }: NewDocModalProps) {
    const [name, setName] = useState('Untitled');
    const [width, setWidth] = useState(String(defaults.width || 1000));
    const [height, setHeight] = useState(String(defaults.height || 700));
    const [background, setBackground] = useState('white');
    const [error, setError] = useState('');

    function applyPreset(w: number, h: number): void {
        setWidth(String(w));
        setHeight(String(h));
        setError('');
    }

    function submit(e: React.FormEvent): void {
        if (e) {
            e.preventDefault();
        }
        const w = Number(width);
        const h = Number(height);
        if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1) {
            setError('Width and height must be whole numbers.');
            return;
        }
        if (w > MAX_DIMENSION || h > MAX_DIMENSION) {
            setError('Maximum document size is ' + MAX_DIMENSION + ' × ' + MAX_DIMENSION + ' px.');
            return;
        }
        const bg = background === 'white' ? '#ffffff' : background === 'secondary' ? defaults.secondary : 'transparent';
        onCreate({ name: name.trim() || 'Untitled', width: w, height: h, background: bg });
    }

    return (
        <Modal
            title="New Document"
            onClose={onCancel}
            footer={
                <>
                    <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
                    <button type="submit" form="new-doc-form" className="btn primary">Create Document</button>
                </>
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
                        onChange={(e) => { setName(e.target.value); }}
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
                            max={MAX_DIMENSION}
                            value={width}
                            onChange={(e) => { setWidth(e.target.value); setError(''); }}
                        />
                    </div>
                    <div className="form-row">
                        <label className="form-label" htmlFor="new-doc-height">Height (px)</label>
                        <input
                            id="new-doc-height"
                            className="text-input"
                            type="number"
                            min="1"
                            max={MAX_DIMENSION}
                            value={height}
                            onChange={(e) => { setHeight(e.target.value); setError(''); }}
                        />
                    </div>
                </div>
                <div className="form-row">
                    <span className="form-label">Presets</span>
                    <div className="preset-row">
                        <button type="button" className="preset-btn" onClick={() => { applyPreset(1000, 700); }}>1000 × 700</button>
                        <button type="button" className="preset-btn" onClick={() => { applyPreset(1280, 720); }}>HD 1280 × 720</button>
                        <button type="button" className="preset-btn" onClick={() => { applyPreset(1920, 1080); }}>Full HD 1920 × 1080</button>
                        <button type="button" className="preset-btn" onClick={() => { applyPreset(1080, 1080); }}>Square 1080</button>
                        <button type="button" className="preset-btn" onClick={() => { applyPreset(800, 600); }}>800 × 600</button>
                    </div>
                </div>
                <div className="form-row">
                    <span className="form-label">Background</span>
                    <div className="radio-row">
                        <label className="radio-option">
                            <input type="radio" name="new-doc-bg" checked={background === 'white'} onChange={() => { setBackground('white'); }} />
                            <span className="bg-choice" style={{ background: '#ffffff' }} />
                            White
                        </label>
                        <label className="radio-option">
                            <input type="radio" name="new-doc-bg" checked={background === 'transparent'} onChange={() => { setBackground('transparent'); }} />
                            <span className="bg-choice" style={{ background: 'checker' }} />
                            Transparent
                        </label>
                        <label className="radio-option">
                            <input type="radio" name="new-doc-bg" checked={background === 'secondary'} onChange={() => { setBackground('secondary'); }} />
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
