import { Modal } from '../Modal';

interface ShortcutsModalProps {
    onClose: () => void;
}

const GROUPS = [
    {
        title: 'Tools',
        items: [
            ['Move', 'V'],
            ['Marquee', 'M'],
            ['Brush / Eraser', 'B / E'],
            ['Bucket / Gradient', 'G / R'],
            ['Eyedropper', 'I'],
            ['Rectangle / Ellipse / Line', 'U / O / L'],
            ['Text / Crop', 'T / C'],
            ['Hand / Zoom', 'H / Z'],
            ['Temporary Hand', 'Space + drag'],
            ['Brush size', '[ / ]'],
            ['Swap / reset colors', 'X / D']
        ]
    },
    {
        title: 'Edit & Layers',
        items: [
            ['Undo / Redo', 'Ctrl+Z / Ctrl+Shift+Z'],
            ['New layer', 'Ctrl+Shift+N'],
            ['Duplicate layer', 'Ctrl+J'],
            ['Merge down', 'Ctrl+E'],
            ['Fill with primary color', 'Alt+Backspace'],
            ['Clear selection / layer', 'Delete'],
            ['Nudge active layer', 'Arrow keys'],
            ['Nudge by 10px', 'Shift + Arrows']
        ]
    },
    {
        title: 'Image & Selection',
        items: [
            ['Adjustments', 'Ctrl+U'],
            ['Invert colors', 'Ctrl+I'],
            ['Select all / Deselect', 'Ctrl+A / Ctrl+D'],
            ['Apply crop', 'Enter'],
            ['Cancel crop or gesture', 'Esc']
        ]
    },
    {
        title: 'File & View',
        items: [
            ['New document', 'Ctrl+N'],
            ['Open image', 'Ctrl+O'],
            ['Save project', 'Ctrl+S'],
            ['Save project as', 'Ctrl+Shift+S'],
            ['Zoom in / out', 'Ctrl+= / Ctrl+-'],
            ['Fit on screen', 'Ctrl+0'],
            ['Actual pixels', 'Ctrl+1'],
            ['Keyboard shortcuts', '?']
        ]
    }
];

export function ShortcutsModal({ onClose }: ShortcutsModalProps) {
    return (
        <Modal title="Keyboard Shortcuts" onClose={onClose} wide
            footer={<button type="button" className="btn primary" onClick={onClose}>Got it</button>}
        >
            <p className="modal-hint">
                Neng Photos is a compact, browser-based image editor: layered compositing, selections, brush/eraser,
                paint bucket, gradients, shapes, text, crop, adjustments, transforms, project saving and PNG/JPEG export.
            </p>
            <div className="shortcuts-grid">
                {GROUPS.map((group) => (
                    <div className="shortcut-group" key={group.title}>
                        <h4>{group.title}</h4>
                        {group.items.map((item) => (
                            <div className="shortcut-row" key={item[0]}>
                                <span>{item[0]}</span>
                                <span className="kbd">{item[1]}</span>
                            </div>
                        ))}
                    </div>
                ))}
            </div>
        </Modal>
    );
}
