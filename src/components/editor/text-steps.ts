import {
  isolateHistory,
  redo,
  redoDepth,
  undo,
  undoDepth,
} from '@codemirror/commands'
import { EditorState, Transaction } from '@codemirror/state'

import { getFileView } from './editor-store'
import {
  currentEditorState,
  scrollOnOpen,
  setEditorState,
} from './editor-states'
import { filesCollection, saveContent } from '#/lib/store/files'
import {
  noteTextReplay,
  recordTextEdit,
  setTextRunner,
} from '#/lib/store/history'
import { diffChange } from '#/lib/xml/edit'
import type { EditorView } from '@codemirror/view'
import type { TextStep } from '#/lib/store/history'

// The text side of the app's undo timeline. Going through CodeMirror's own
// history keeps changes other pages made to the file. A step it no longer
// has, as after its tab closed or on a line that was left behind, is made
// from the texts kept with it instead.

type Direction = 'undo' | 'redo'

/** The steps in each file's CodeMirror redo history, the next one last. */
const redoable = new Map<string, Array<TextStep>>()

/** Whether the steps being shown now are the timeline's own doing. */
let showing = false

/** Puts an edit made in `fileId` on the timeline. */
export function recordTransaction(fileId: string, tr: Transaction) {
  if (showing || !tr.docChanged) return
  if (tr.annotation(Transaction.addToHistory) === false) return
  const { startState, state, changes } = tr
  // The browser's Undo and ⌘U run CodeMirror's commands themselves.
  if (tr.isUserEvent('undo')) {
    const step = noteTextReplay(fileId, 'undo')
    if (step) redoable.set(fileId, [...(redoable.get(fileId) ?? []), step])
    return
  }
  if (tr.isUserEvent('redo')) {
    noteTextReplay(fileId, 'redo')
    redoable.get(fileId)?.pop()
    return
  }
  redoable.delete(fileId)
  recordTextEdit(
    {
      fileId,
      event: tr.annotation(Transaction.userEvent) ?? '',
      changes,
      before: startState.doc,
      after: state.doc,
      selectionBefore: startState.selection,
      selection: state.selection,
    },
    undoDepth(state) === undoDepth(startState),
  )
}

/** A file whose steps are being replayed, shown once they all are. */
interface Work {
  view: EditorView | undefined
  /** The state comes from an editor, with its extensions and history. */
  kept: boolean
  state: EditorState
  transactions: Array<Transaction>
}
const work = new Map<string, Work>()

function workOn(fileId: string) {
  const started = work.get(fileId)
  if (started) return started
  const file = filesCollection.get(fileId)
  if (file?.deletedAt !== null) return
  const view = getFileView(fileId)
  const kept = view?.state ?? currentEditorState(fileId, file.content)
  const entry: Work = {
    view,
    kept: !!kept,
    state: kept ?? EditorState.create({ doc: file.content }),
    transactions: [],
  }
  work.set(fileId, entry)
  return entry
}

/** The transaction CodeMirror's own history has for `step`, if it does. */
function fromHistory(state: EditorState, step: TextStep, direction: Direction) {
  let found: Transaction | undefined
  const target = {
    state,
    dispatch: (tr: Transaction) => {
      found = tr
    },
  }
  const ahead = redoable.get(step.fileId) ?? []
  if (direction === 'undo') {
    if (undoDepth(state) > 0 && undo(target))
      redoable.set(step.fileId, [...ahead, step])
  } else if (ahead.at(-1) === step && redoDepth(state) === ahead.length) {
    if (redo(target)) redoable.set(step.fileId, ahead.slice(0, -1))
  }
  return found
}

/** The same change, made from the texts kept with `step`. */
function fromTexts(state: EditorState, step: TextStep, direction: Direction) {
  const undoing = direction === 'undo'
  const from = undoing ? step.after : step.before
  const to = undoing ? step.before : step.after
  // Redone steps are new to CodeMirror's history, which then drops its own.
  if (!undoing) redoable.delete(step.fileId)
  const spec = {
    userEvent: direction,
    scrollIntoView: true,
    filter: false,
    annotations: undoing
      ? Transaction.addToHistory.of(false)
      : isolateHistory.of('full'),
  }
  if (step.changes && state.doc.eq(from))
    return state.update({
      ...spec,
      changes: undoing ? step.changes.invert(step.before) : step.changes,
      selection: undoing ? step.selectionBefore : step.selection,
    })
  const change = diffChange(state.doc.toString(), to.toString())
  return state.update({
    ...spec,
    changes: change ?? [],
    selection: change ? { anchor: change.from } : undefined,
  })
}

function run(step: TextStep, direction: Direction) {
  const entry = workOn(step.fileId)
  if (!entry) return false
  const { state } = entry
  const tr =
    fromHistory(state, step, direction) ?? fromTexts(state, step, direction)
  entry.transactions.push(tr)
  entry.state = tr.state
  return true
}

/** Shows and saves the replayed files, each in one update. */
function flush() {
  const entries = [...work]
  work.clear()
  showing = true
  try {
    for (const [fileId, { view, kept, state, transactions }] of entries) {
      if (!transactions.length) continue
      if (view) {
        view.dispatch(transactions)
        continue
      }
      if (kept) setEditorState(fileId, state)
      scrollOnOpen(fileId, state.selection.main.head)
      saveContent({ id: fileId, content: state.doc.toString() })
    }
  } finally {
    showing = false
  }
}

setTextRunner({ run, flush })
