import { useEditor } from './hooks/useEditor';
import { TopBar } from './components/TopBar';
import { OptionsBar } from './components/OptionsBar';
import { Toolbar } from './components/Toolbar';
import { Sidebar } from './components/Sidebar';
import { StatusBar } from './components/StatusBar';
import { ModalHost } from './components/ModalHost';
import { ToastList } from './components/ToastList';

export function App() {
    const editor = useEditor();
    const doc = editor.doc;
    const view = editor.view;
    const settings = editor.settings;

    return (
        <div className="app">
            <TopBar editor={editor} />
            <OptionsBar editor={editor} />
            <div className="workspace">
                <Toolbar editor={editor} />
                <main className="center">
                    <div
                        className="viewport"
                        ref={editor.viewportRef}
                        onDragOver={(e) => { e.preventDefault(); }}
                        onDrop={editor.onViewportDrop}
                    >
                        <div
                            className="stage"
                            style={{
                                left: view.panX,
                                top: view.panY,
                                width: doc.width * view.zoom,
                                height: doc.height * view.zoom
                            }}
                        >
                            <canvas ref={editor.compositeCanvasRef} className="composite-canvas" />
                            <canvas
                                ref={editor.overlayCanvasRef}
                                className="overlay-canvas"
                                style={{ cursor: editor.cursorMode }}
                                onPointerDown={editor.onOverlayPointerDown}
                                onPointerMove={editor.onOverlayPointerMove}
                                onPointerUp={editor.onOverlayPointerUp}
                                onPointerCancel={editor.onOverlayPointerUp}
                                onPointerLeave={editor.onOverlayPointerLeave}
                                onContextMenu={(e) => { e.preventDefault(); }}
                            />
                        </div>
                    </div>
                    <StatusBar editor={editor} />
                </main>
                <Sidebar editor={editor} />
            </div>
            <input
                ref={editor.primaryInputRef}
                type="color"
                className="visually-hidden"
                tabIndex={-1}
                value={settings.primary}
                onChange={(e) => { editor.updateSetting('primary', e.target.value); }}
            />
            <input
                ref={editor.secondaryInputRef}
                type="color"
                className="visually-hidden"
                tabIndex={-1}
                value={settings.secondary}
                onChange={(e) => { editor.updateSetting('secondary', e.target.value); }}
            />
            <input
                ref={editor.openFileInputRef}
                type="file"
                accept="image/*"
                className="visually-hidden"
                tabIndex={-1}
                onChange={editor.handleOpenFileInput}
            />
            <input
                ref={editor.placeFileInputRef}
                type="file"
                accept="image/*"
                className="visually-hidden"
                tabIndex={-1}
                onChange={editor.handlePlaceFileInput}
            />
            <ModalHost editor={editor} />
            <ToastList toasts={editor.toasts} />
        </div>
    );
}
