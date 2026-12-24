import type * as React from 'react';
import type { Editor } from './Editor';
import type { EditorDocument, LayerText, ProjectRecord, SerializedDocument, SerializedLayer } from '../types';
import { MAX_IMAGE_DIM } from '../lib/constants';
import { createCanvas, createDocument, createLayerObject, drawDataUrlToLayer, loadImageFile, measureTextBounds, stripExtension } from '../lib/canvas';

export function createIOActions(editor: Editor) {
    function loadDocumentAsCurrent(doc: EditorDocument, historyLabel: string): void {
        editor.gesture = null;
        editor.previewRect = null;
        editor.opacityGesture = null;
        editor.textSession = null;
        editor.adjustSession = null;
        editor.doc = doc;
        editor.setSelectionBoth(null);
        editor.setCropBoth(null);
        editor.setRenaming(null);
        editor.resetHistory(historyLabel);
        editor.bump();
        editor.requestRender();
        editor.fitView();
        editor.requestOverlay();
    }

    function createNewDocument(opts: { name: string; width: number; height: number; background: string }): void {
        const doc = createDocument({
            name: opts.name || 'Untitled',
            width: opts.width,
            height: opts.height,
            background: opts.background
        });
        loadDocumentAsCurrent(doc, 'New document');
        editor.setModal(null);
    }

    async function openImageFile(file: File): Promise<void> {
        try {
            const img = await loadImageFile(file);
            let w = img.naturalWidth || img.width;
            let h = img.naturalHeight || img.height;
            if (!w || !h) {
                editor.toast('That image has no usable dimensions.', 'error');
                return;
            }
            const scale = Math.min(1, MAX_IMAGE_DIM / Math.max(w, h));
            w = Math.max(1, Math.round(w * scale));
            h = Math.max(1, Math.round(h * scale));
            const doc = createDocument({ name: stripExtension(file.name) || 'Untitled', width: w, height: h, background: 'transparent' });
            const layer = doc.layers[0];
            layer.name = 'Background';
            layer.ctx.drawImage(img, 0, 0, w, h);
            layer.rev = 1;
            editor.setModal(null);
            loadDocumentAsCurrent(doc, 'Open image');
            if (scale < 1) {
                editor.toast('Image was scaled to ' + w + ' × ' + h + ' for performance.');
            } else {
                editor.toast('Opened ' + file.name, 'success');
            }
        } catch (err) {
            editor.toast('Could not open that image file.', 'error');
        }
    }

    async function placeImageFile(file: File): Promise<void> {
        try {
            const img = await loadImageFile(file);
            const doc = editor.doc;
            const iw = img.naturalWidth || img.width;
            const ih = img.naturalHeight || img.height;
            if (!iw || !ih) {
                return;
            }
            const scale = Math.min(1, doc.width / iw, doc.height / ih);
            const w = Math.max(1, Math.round(iw * scale));
            const h = Math.max(1, Math.round(ih * scale));
            const x = Math.round((doc.width - w) / 2);
            const y = Math.round((doc.height - h) / 2);
            const layer = createLayerObject({ name: stripExtension(file.name) || 'Image', width: doc.width, height: doc.height });
            layer.ctx.drawImage(img, x, y, w, h);
            layer.rev = 1;
            editor.insertLayerAboveActive(layer, doc);
            doc.activeLayerId = layer.id;
            editor.pushHistory('Place image');
            editor.requestRender();
            editor.bump();
            editor.toast('Placed ' + file.name, 'success');
        } catch (err) {
            editor.toast('Could not place that image file.', 'error');
        }
    }

    function handleOpenFileInput(e: React.ChangeEvent<HTMLInputElement>): void {
        const file = e.target.files && e.target.files[0];
        e.target.value = '';
        if (file) {
            void openImageFile(file);
        }
    }

    function handlePlaceFileInput(e: React.ChangeEvent<HTMLInputElement>): void {
        const file = e.target.files && e.target.files[0];
        e.target.value = '';
        if (file) {
            void placeImageFile(file);
        }
    }

    function triggerOpenFile(): void {
        if (editor.openFileInputRef.current) {
            editor.openFileInputRef.current.click();
        }
    }

    function triggerPlaceFile(): void {
        if (editor.placeFileInputRef.current) {
            editor.placeFileInputRef.current.click();
        }
    }

    function onViewportDrop(e: React.DragEvent<HTMLDivElement>): void {
        e.preventDefault();
        const files = Array.from(e.dataTransfer?.files || []);
        for (const file of files) {
            if (file.type && file.type.indexOf('image/') === 0) {
                void placeImageFile(file);
                return;
            }
        }
        if (files.length) {
            editor.toast('Drop an image file to place it on the canvas.', 'error');
        }
    }

    function makeThumbnail(doc: EditorDocument): string {
        editor.renderCompositeNow();
        const source = editor.compositeCanvasRef.current;
        if (!source) {
            return '';
        }
        const scale = Math.min(1, 200 / Math.max(doc.width, doc.height));
        const w = Math.max(1, Math.round(doc.width * scale));
        const h = Math.max(1, Math.round(doc.height * scale));
        const c = createCanvas(w, h);
        const ctx = c.getContext('2d')!;
        ctx.drawImage(source, 0, 0, w, h);
        return c.toDataURL('image/png');
    }

    function serializeDocument(doc: EditorDocument, name: string): SerializedDocument {
        return {
            name,
            width: doc.width,
            height: doc.height,
            activeLayerId: doc.activeLayerId,
            thumbnail: makeThumbnail(doc),
            layers: doc.layers.map((l) => ({
                id: l.id,
                name: l.name,
                visible: !!l.visible,
                opacity: l.opacity,
                blendMode: l.blendMode,
                type: l.type,
                dataUrl: l.canvas.toDataURL('image/png'),
                text: l.type === 'text' && l.text ? {
                    content: l.text.content,
                    x: l.text.x,
                    y: l.text.y,
                    fontSize: l.text.fontSize,
                    fontFamily: l.text.fontFamily,
                    bold: !!l.text.bold,
                    italic: !!l.text.italic,
                    color: l.text.color
                } : null
            }))
        };
    }

    async function saveProjectAs(name: string): Promise<boolean> {
        const doc = editor.doc;
        try {
            editor.renderCompositeNow();
            const payload = {
                id: doc.projectId || undefined,
                name,
                document: serializeDocument(doc, name)
            };
            const res = await fetch('/api/projects', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            let data: any = {};
            try {
                data = await res.json();
            } catch (err) {
                data = {};
            }
            if (!res.ok || !data.project) {
                editor.toast(data.error || 'Could not save the project.', 'error');
                return false;
            }
            doc.projectId = data.project.id;
            doc.name = data.project.name || name;
            editor.setModal(null);
            editor.bump();
            editor.toast('Saved “' + doc.name + '”', 'success');
            return true;
        } catch (err) {
            editor.toast('Could not reach the server to save the project.', 'error');
            return false;
        }
    }

    function quickSave(): void {
        const doc = editor.doc;
        if (doc.projectId) {
            void saveProjectAs(doc.name);
        } else {
            editor.setModal({ type: 'save' });
        }
    }

    async function openProject(id: string): Promise<boolean> {
        try {
            const res = await fetch('/api/projects/' + encodeURIComponent(id));
            let data: any = {};
            try {
                data = await res.json();
            } catch (err) {
                data = {};
            }
            if (!res.ok || !data.project) {
                editor.toast(data.error || 'Could not open the project.', 'error');
                return false;
            }
            const project: ProjectRecord = data.project;
            const d = project.document;
            const doc: EditorDocument = {
                name: project.name,
                width: d.width,
                height: d.height,
                layers: [],
                activeLayerId: null,
                projectId: project.id,
                layerCounter: Math.max(1, d.layers.length)
            };
            for (const l of d.layers) {
                const layer = createLayerObject({
                    id: l.id,
                    name: l.name,
                    width: d.width,
                    height: d.height,
                    type: l.type,
                    visible: l.visible,
                    opacity: l.opacity,
                    blendMode: l.blendMode
                });
                await drawDataUrlToLayer(layer, l.dataUrl);
                layer.rev = 1;
                if (l.type === 'text' && l.text) {
                    layer.text = {
                        content: l.text.content,
                        x: l.text.x,
                        y: l.text.y,
                        fontSize: l.text.fontSize,
                        fontFamily: l.text.fontFamily,
                        bold: !!l.text.bold,
                        italic: !!l.text.italic,
                        color: l.text.color
                    } as LayerText;
                    layer.text.bounds = measureTextBounds(layer.text);
                }
                doc.layers.push(layer);
            }
            let activeExists = false;
            for (const layer of doc.layers) {
                if (layer.id === d.activeLayerId) {
                    activeExists = true;
                    break;
                }
            }
            doc.activeLayerId = activeExists ? d.activeLayerId : doc.layers[doc.layers.length - 1].id;
            editor.setModal(null);
            loadDocumentAsCurrent(doc, 'Open project');
            editor.toast('Opened “' + doc.name + '”', 'success');
            return true;
        } catch (err) {
            editor.toast('Could not open that project.', 'error');
            return false;
        }
    }

    async function deleteProject(id: string): Promise<boolean> {
        try {
            const res = await fetch('/api/projects/' + encodeURIComponent(id), { method: 'DELETE' });
            let data: any = {};
            try {
                data = await res.json();
            } catch (err) {
                data = {};
            }
            if (!res.ok) {
                editor.toast(data.error || 'Could not delete the project.', 'error');
                return false;
            }
            if (editor.doc.projectId === id) {
                editor.doc.projectId = null;
                editor.bump();
            }
            editor.toast('Project deleted.', 'success');
            return true;
        } catch (err) {
            editor.toast('Could not reach the server.', 'error');
            return false;
        }
    }

    function exportImage(format: 'png' | 'jpeg'): void {
        const doc = editor.doc;
        editor.renderCompositeNow();
        const source = editor.compositeCanvasRef.current;
        if (!source) {
            return;
        }
        const baseName = String(doc.name || 'neng-photo').trim().replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'neng-photo';
        const filename = baseName + (format === 'jpeg' ? '.jpg' : '.png');
        function done(blob: Blob | null): void {
            if (!blob) {
                editor.toast('Export failed.', 'error');
                return;
            }
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => { URL.revokeObjectURL(url); }, 2000);
            editor.toast('Exported ' + filename, 'success');
        }
        if (format === 'jpeg') {
            const tmp = createCanvas(doc.width, doc.height);
            const tctx = tmp.getContext('2d')!;
            tctx.fillStyle = '#ffffff';
            tctx.fillRect(0, 0, tmp.width, tmp.height);
            tctx.drawImage(source, 0, 0);
            tmp.toBlob(done, 'image/jpeg', 0.92);
        } else {
            source.toBlob(done, 'image/png');
        }
    }

    return {
        loadDocumentAsCurrent,
        createNewDocument,
        openImageFile,
        placeImageFile,
        handleOpenFileInput,
        handlePlaceFileInput,
        triggerOpenFile,
        triggerPlaceFile,
        onViewportDrop,
        makeThumbnail,
        serializeDocument,
        saveProjectAs,
        quickSave,
        openProject,
        deleteProject,
        exportImage
    };
}

export type { SerializedLayer };
