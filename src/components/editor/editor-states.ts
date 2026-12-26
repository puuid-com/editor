import { Annotation, Transaction } from '@codemirror/state'
import { EditorView } from '@codemirror/view'

import { dropParse } from './parse'
import { diffChange } from '#/lib/xml/edit'
import type {
  EditorState,
  StateEffect,
  TransactionSpec,
} from '@codemirror/state'
import type { TextChange } from '#/lib/xml/edit'

/** Prevents synchronized changes from being saved back to the collection. */
export const remoteSync = Annotation.define<boolean>()

export function remoteChange(changes: TextChange): TransactionSpec {
  return {
    changes,
    annotations: [remoteSync.of(true), Transaction.addToHistory.of(false)],
  }
}

// Keep undo history and selection across file switches and editor remounts.
const states = new Map<string, EditorState>()

// Where each file was scrolled to, so it reads on from there after another
// tab took its editor, or after its pane moved and the editor started over.
const scrolls = new Map<string, StateEffect<unknown>>()

/** Keeps the state of a file its editor stops showing. */
export function keepEditorState(fileId: string, view: EditorView) {
  states.set(fileId, view.state)
  scrolls.set(fileId, view.scrollSnapshot())
}

/** Replaces the state kept for a file no editor shows. */
export function setEditorState(fileId: string, state: EditorState) {
  states.set(fileId, state)
}

export function getEditorState(fileId: string) {
  return states.get(fileId)
}

/** The state kept for a file, caught up with `content`. */
export function currentEditorState(fileId: string, content: string) {
  const state = states.get(fileId)
  const diff = state && diffChange(state.doc.toString(), content)
  return diff ? state.update(remoteChange(diff)).state : state
}

/** Where to scroll a file to when its editor opens. */
export function keptScroll(fileId: string) {
  return scrolls.get(fileId)
}

/** Opens a file at `pos` the next time an editor shows it. */
export function scrollOnOpen(fileId: string, pos: number) {
  scrolls.set(fileId, EditorView.scrollIntoView(pos, { y: 'center' }))
}

/** Forgets a file's editor state after deleting or archiving it. */
export function dropEditorState(fileId: string) {
  states.delete(fileId)
  scrolls.delete(fileId)
  dropParse(fileId)
}
