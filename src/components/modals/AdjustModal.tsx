import { Modal } from '../Modal';
import type { AdjustKey, AdjustValues } from '../../types';

interface AdjustModalProps {
    values: AdjustValues;
    hasSelection: boolean;
    onChange: (key: AdjustKey, value: number) => void;
    onApply: () => void;
    onCancel: () => void;
}

const ROWS: Array<{ key: AdjustKey; label: string; min: number; max: number }> = [
    { key: 'brightness', label: 'Brightness', min: -100, max: 100 },
    { key: 'contrast', label: 'Contrast', min: -100, max: 100 },
    { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
    { key: 'hue', label: 'Hue', min: -180, max: 180 },
    { key: 'blur', label: 'Blur', min: 0, max: 20 }
];

export function AdjustModal({ values, hasSelection, onChange, onApply, onCancel }: AdjustModalProps) {
    function resetAll(): void {
        onChange('brightness', 0);
        onChange('contrast', 0);
        onChange('saturation', 0);
        onChange('hue', 0);
        onChange('blur', 0);
    }
    return (
        <Modal
            title="Adjustments"
            onClose={onCancel}
            footer={
                <>
                    <button type="button" className="btn ghost" onClick={resetAll} style={{ marginRight: 'auto' }}>Reset</button>
                    <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
                    <button type="button" className="btn primary" onClick={onApply}>Apply</button>
                </>
            }
        >
            <p className="modal-hint">
                Preview adjustments live on the active layer{hasSelection ? ' (only inside the current selection)' : ''}. Click Apply to commit them to the layer.
            </p>
            <div className="adjust-grid">
                <div className="adjust-section-title">Light &amp; Color</div>
                {ROWS.slice(0, 4).map((row) => (
                    <div className="adjust-row" key={row.key}>
                        <label htmlFor={'adjust-' + row.key}>{row.label}</label>
                        <input
                            id={'adjust-' + row.key}
                            type="range"
                            min={row.min}
                            max={row.max}
                            step="1"
                            value={values[row.key]}
                            onChange={(e) => { onChange(row.key, Number(e.target.value)); }}
                        />
                        <span className="value">{values[row.key] > 0 && row.key !== 'blur' ? '+' : ''}{values[row.key]}</span>
                    </div>
                ))}
                <div className="adjust-section-title">Focus</div>
                {ROWS.slice(4).map((row) => (
                    <div className="adjust-row" key={row.key}>
                        <label htmlFor={'adjust-' + row.key}>{row.label}</label>
                        <input
                            id={'adjust-' + row.key}
                            type="range"
                            min={row.min}
                            max={row.max}
                            step="1"
                            value={values[row.key]}
                            onChange={(e) => { onChange(row.key, Number(e.target.value)); }}
                        />
                        <span className="value">{values[row.key]} px</span>
                    </div>
                ))}
            </div>
        </Modal>
    );
}
