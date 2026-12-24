import { useEffect, useState } from 'react';
import { Modal } from '../Modal';
import { Icon } from '../Icon';
import type { ProjectMeta } from '../../types';

interface OpenProjectModalProps {
    onCancel: () => void;
    onLoad: (id: string) => Promise<unknown>;
    onDelete: (id: string) => Promise<boolean>;
}

function formatProjectDate(iso: string): string {
    const date = new Date(iso);
    if (isNaN(date.getTime())) {
        return '';
    }
    return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function OpenProjectModal({ onCancel, onLoad, onDelete }: OpenProjectModalProps) {
    const [projects, setProjects] = useState<ProjectMeta[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [busyId, setBusyId] = useState<string | null>(null);

    async function refresh(): Promise<void> {
        setLoading(true);
        setError('');
        try {
            const res = await fetch('/api/projects');
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || 'Failed to load projects');
            }
            setProjects(data.projects || []);
        } catch (err) {
            setError((err as Error).message || 'Failed to load projects.');
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        void refresh();
    }, []);

    async function handleLoad(id: string): Promise<void> {
        setBusyId(id);
        await onLoad(id);
        setBusyId(null);
    }

    async function handleDelete(id: string): Promise<void> {
        setBusyId(id);
        const ok = await onDelete(id);
        setBusyId(null);
        if (ok) {
            void refresh();
        }
    }

    return (
        <Modal title="Open Project" onClose={onCancel} wide
            footer={
                <>
                    <span className="left">Saved on this server</span>
                    <button type="button" className="btn" onClick={() => { void refresh(); }} disabled={loading}>Refresh</button>
                    <button type="button" className="btn ghost" onClick={onCancel}>Close</button>
                </>
            }
        >
            {loading ? <div className="empty-note">Loading projects…</div> : null}
            {!loading && error ? <div className="empty-note">{error}</div> : null}
            {!loading && !error && projects.length === 0 ? (
                <div className="empty-note">
                    <strong>No saved projects yet</strong>
                    Use File → Save Project (Ctrl+S) to keep your layered document for later.
                </div>
            ) : null}
            {!loading && !error && projects.length > 0 ? (
                <div className="project-list">
                    {projects.map((project) => {
                        const busy = busyId === project.id;
                        return (
                            <div className="project-card" key={project.id}>
                                {project.thumbnail ? (
                                    <img className="project-thumb" src={project.thumbnail} alt="" />
                                ) : (
                                    <div className="project-thumb" />
                                )}
                                <div className="project-info">
                                    <span className="project-name">{project.name}</span>
                                    <span className="project-meta">
                                        {project.width} × {project.height} px · {project.layerCount} {project.layerCount === 1 ? 'layer' : 'layers'}
                                    </span>
                                    <span className="project-meta">Updated {formatProjectDate(project.updatedAt)}</span>
                                </div>
                                <div className="project-actions">
                                    <button type="button" className="btn small primary" disabled={busyId !== null} onClick={() => { void handleLoad(project.id); }}>
                                        {busy ? '…' : 'Open'}
                                    </button>
                                    <button type="button" className="icon-btn" title="Delete project" disabled={busyId !== null} onClick={() => { void handleDelete(project.id); }}>
                                        <Icon name="trash" size={15} />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : null}
        </Modal>
    );
}
