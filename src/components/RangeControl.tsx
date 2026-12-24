interface RangeControlProps {
    label: string;
    value: number;
    min: number;
    max: number;
    unit?: string;
    width?: number;
    onChange: (value: number) => void;
}

export function RangeControl({ label, value, min, max, unit, width, onChange }: RangeControlProps) {
    return (
        <div className="opt-group">
            <span className="opt-label">{label}</span>
            <input
                type="range"
                min={min}
                max={max}
                step="1"
                value={value}
                style={{ width: width || 110 }}
                onChange={(e) => { onChange(Number(e.target.value)); }}
            />
            <input
                className="num-input"
                type="number"
                min={min}
                max={max}
                value={value}
                onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === '') {
                        return;
                    }
                    const n = Number(raw);
                    if (Number.isFinite(n)) {
                        onChange(Math.min(max, Math.max(min, Math.round(n))));
                    }
                }}
            />
            {unit ? <span className="unit">{unit}</span> : null}
        </div>
    );
}
