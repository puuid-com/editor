import { history, historyKeymap, redo, undo } from '@codemirror/commands'
import { EditorView } from '@codemirror/view'

import { getFileView } from './editor-store'
import { fileIdField } from './file-id'
import { recordTransaction } from './text-steps'
import { STEP_LIMIT, redoStep, undoStep } from '#/lib/store/history'
import type { KeyBinding } from '@codemirror/view'

// Puts each file's text history on the app's one undo timeline, so ⌘Z in the
// editor takes back a pin or a colour made after the last edit, and the
// other way round.

function fileIn(view: EditorView | null) {
  return view?.state.field(fileIdField, false) || null
}

/** Undoes the latest change: this editor's text, or one made elsewhere. */
export function undoIn(view: EditorView | null) {
  const fileId = fileIn(view)
  // An editor of no file only has its own history.
  if (view && (!fileId || getFileView(fileId) !== view)) return undo(view)
  return undoStep(fileId)
}

export function redoIn(view: EditorView | null) {
  const fileId = fileIn(view)
  if (view && (!fileId || getFileView(fileId) !== view)) return redo(view)
  return redoStep(fileId)
}

/** Puts each edit made in an editor on the app timeline. */
const recordSteps = EditorView.updateListener.of((update) => {
  const fileId = update.state.field(fileIdField, false)
  if (!fileId) return
  for (const tr of update.transactions) recordTransaction(fileId, tr)
})

/** The editor's history, as deep as the app's timeline. */
export function editorHistory() {
  return [history({ minDepth: STEP_LIMIT }), recordSteps]
}

/** CodeMirror's history keys, going through the app timeline. */
export const historyKeys: ReadonlyArray<KeyBinding> = historyKeymap.map(
  (binding) =>
    binding.run === undo
      ? { ...binding, run: undoIn }
      : binding.run === redo
        ? { ...binding, run: redoIn }
        : binding,
)
