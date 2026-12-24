import { useState } from 'react';
import { Modal } from '../Modal';

interface SaveModalProps {
    defaultName: string;
    onCancel: () => void;
    onSave: (name: string) => Promise<boolean>;
}

export function SaveModal({ defaultName, onCancel, onSave }: SaveModalProps) {
    const [name, setName] = useState(defaultName || 'Untitled');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function submit(e: React.FormEvent): Promise<void> {
        if (e) {
            e.preventDefault();
        }
        const trimmed = name.trim();
        if (!trimmed) {
            setError('Please enter a project name.');
            return;
        }
        setBusy(true);
        setError('');
        const ok = await onSave(trimmed);
        if (!ok) {
            setBusy(false);
            setError('Could not save the project. Please try again.');
        }
    }

    return (
        <Modal
            title="Save Project"
            onClose={onCancel}
            footer={
                <>
                    <button type="button" className="btn ghost" onClick={onCancel} disabled={busy}>Cancel</button>
                    <button type="submit" form="save-project-form" className="btn primary" disabled={busy}>
                        {busy ? 'Saving…' : 'Save Project'}
                    </button>
                </>
            }
        >
            <p className="modal-hint">
                Projects are stored on the Neng Photos server, including every layer, the layer order, text layers, opacity and blend modes.
            </p>
            <form id="save-project-form" onSubmit={(e) => { void submit(e); }}>
                <div className="form-row">
                    <label className="form-label" htmlFor="save-project-name">Project name</label>
                    <input
                        id="save-project-name"
                        className="text-input"
                        value={name}
                        autoFocus
                        maxLength={80}
                        onChange={(e) => { setName(e.target.value); setError(''); }}
                    />
                </div>
                {error ? <div className="error-text">{error}</div> : null}
            </form>
        </Modal>
    );
}
