import type { Editor } from '../editor/Editor';
import { NewDocModal } from './modals/NewDocModal';
import { SaveModal } from './modals/SaveModal';
import { OpenProjectModal } from './modals/OpenProjectModal';
import { ResizeModal } from './modals/ResizeModal';
import { AdjustModal } from './modals/AdjustModal';
import { ShortcutsModal } from './modals/ShortcutsModal';

interface ModalHostProps {
    editor: Editor;
}

export function ModalHost({ editor }: ModalHostProps) {
    const modal = editor.modal;
    if (!modal) {
        return null;
    }
    const doc = editor.doc;
    if (modal.type === 'new') {
        return (
            <NewDocModal
                defaults={{ width: doc.width, height: doc.height, secondary: editor.settings.secondary }}
                onCancel={() => { editor.setModal(null); }}
                onCreate={editor.createNewDocument}
            />
        );
    }
    if (modal.type === 'save') {
        return (
            <SaveModal
                defaultName={doc.name || 'Untitled'}
                onCancel={() => { editor.setModal(null); }}
                onSave={editor.saveProjectAs}
            />
        );
    }
    if (modal.type === 'open') {
        return (
            <OpenProjectModal
                onCancel={() => { editor.setModal(null); }}
                onLoad={(id) => editor.openProject(id)}
                onDelete={editor.deleteProject}
            />
        );
    }
    if (modal.type === 'resize') {
        return (
            <ResizeModal
                currentWidth={doc.width}
                currentHeight={doc.height}
                onCancel={() => { editor.setModal(null); }}
                onApply={editor.applyResize}
            />
        );
    }
    if (modal.type === 'adjust') {
        return (
            <AdjustModal
                values={editor.adjustValues}
                hasSelection={!!(editor.adjustSession && editor.adjustSession.selection)}
                onChange={editor.handleAdjustChange}
                onApply={editor.commitAdjustments}
                onCancel={editor.cancelAdjustments}
            />
        );
    }
    if (modal.type === 'shortcuts') {
        return <ShortcutsModal onClose={() => { editor.setModal(null); }} />;
    }
    return null;
}
