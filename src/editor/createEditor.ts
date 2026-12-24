import type { Editor } from './Editor';
import { createRuntime } from './runtime';
import { createHistoryActions } from './history';
import { createRenderActions } from './render';
import { createViewActions } from './view';
import { createLayerActions } from './layers';
import { createPaintingActions } from './painting';
import { createTextEditActions } from './text-edit';
import { createImageActions } from './image';
import { createIOActions } from './io';
import { createShortcutActions } from './shortcuts';

export function createEditor(notify: () => void): Editor {
    const editor = createRuntime(notify);
    Object.assign(editor, createHistoryActions(editor));
    Object.assign(editor, createRenderActions(editor));
    Object.assign(editor, createViewActions(editor));
    Object.assign(editor, createLayerActions(editor));
    Object.assign(editor, createPaintingActions(editor));
    Object.assign(editor, createTextEditActions(editor));
    Object.assign(editor, createImageActions(editor));
    Object.assign(editor, createIOActions(editor));
    Object.assign(editor, createShortcutActions(editor));
    return editor;
}
