import { useState } from 'react';
import { Modal } from '../Modal';
import { MAX_DIMENSION } from '../../lib/pure';

interface ResizeModalProps {
    currentWidth: number;
    currentHeight: number;
    onCancel: () => void;
    onApply: (w: number, h: number) => void;
}

export function ResizeModal({ currentWidth, currentHeight, onCancel, onApply }: ResizeModalProps) {
    const aspect = currentWidth / currentHeight;
    const [width, setWidth] = useState(String(currentWidth));
    const [height, setHeight] = useState(String(currentHeight));
    const [lock, setLock] = useState(true);
    const [error, setError] = useState('');

    function changeWidth(raw: string): void {
        setWidth(raw);
        setError('');
        if (lock) {
            const n = Number(raw);
            if (raw !== '' && Number.isFinite(n) && n > 0) {
                setHeight(String(Math.max(1, Math.round(n / aspect))));
            }
        }
    }

    function changeHeight(raw: string): void {
        setHeight(raw);
        setError('');
        if (lock) {
            const n = Number(raw);
            if (raw !== '' && Number.isFinite(n) && n > 0) {
                setWidth(String(Math.max(1, Math.round(n * aspect))));
            }
        }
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
            setError('Maximum image size is ' + MAX_DIMENSION + ' × ' + MAX_DIMENSION + ' px.');
            return;
        }
        onApply(w, h);
    }

    return (
        <Modal title="Image Size"
            onClose={onCancel}
            footer={
                <>
                    <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
                    <button type="submit" form="resize-form" className="btn primary">Resize Image</button>
                </>
            }
        >
            <p className="modal-hint">Scales every layer and the document. Image quality may soften when enlarging. Undo with Ctrl+Z if needed.</p>
            <form id="resize-form" onSubmit={submit}>
                <div className="form-grid">
                    <div className="form-row">
                        <label className="form-label" htmlFor="resize-width">Width (px)</label>
                        <input id="resize-width" className="text-input" type="number" min="1" max={MAX_DIMENSION} value={width} onChange={(e) => { changeWidth(e.target.value); }} />
                    </div>
                    <div className="form-row">
                        <label className="form-label" htmlFor="resize-height">Height (px)</label>
                        <input id="resize-height" className="text-input" type="number" min="1" max={MAX_DIMENSION} value={height} onChange={(e) => { changeHeight(e.target.value); }} />
                    </div>
                </div>
                <label className="check-label" style={{ marginTop: '12px' }}>
                    <input type="checkbox" checked={lock} onChange={(e) => { setLock(e.target.checked); }} />
                    Constrain proportions
                </label>
                {error ? <div className="error-text">{error}</div> : null}
            </form>
        </Modal>
    );
}
