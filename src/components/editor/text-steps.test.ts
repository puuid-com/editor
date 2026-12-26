import { redo, undo, undoDepth } from '@codemirror/commands'
import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { createEditorSession } from './editor-session'
import { dropEditorState } from './editor-states'
import { registerFileView } from './editor-store'
import { editorHistory, redoIn, undoIn } from './undo'
import {
  archiveFile,
  createFile,
  filesCollection,
  saveContent,
  settleContentSave,
} from '#/lib/store/files'
import {
  flushHistory,
  goToStep,
  historyDepths,
  historySteps,
  resetHistory,
  withoutHistory,
} from '#/lib/store/history'
import { settleWrites } from '#/lib/store/persist'
import { workspaceReady } from '#/lib/store/workspace'

beforeAll(() => workspaceReady())

const dispose: Array<() => void> = []

afterEach(async () => {
  dispose.splice(0).forEach((stop) => stop())
  await settleContentSave()
  await withoutHistory(async () => {
    const ids = [...filesCollection.keys()]
    for (const id of ids) dropEditorState(id)
    if (ids.length) await filesCollection.delete(ids).isPersisted.promise
  })
  await settleWrites()
  resetHistory()
})

const extensions = [
  editorHistory(),
  EditorState.allowMultipleSelections.of(true),
  EditorView.updateListener.of((update) => {
    if (update.docChanged)
      saveContent({ id: shown, content: update.state.doc.toString() })
  }),
]
let shown = ''

/** An editor for files `a` and `b`, showing `a`. */
function start() {
  const [a, b] = withoutHistory(() =>
    ['a.txt', 'b.txt'].map((name) => createFile(name, '').id),
  )
  const view = new EditorView({ parent: document.body })
  const session = createEditorSession(view, {
    onRemoteChange: () => undefined,
    onLanguageChange: () => undefined,
  })
  const open = (id: string) => {
    shown = id
    session.open(id, extensions)
    registerFileView(id, view)
  }
  open(a)
  dispose.push(() => {
    registerFileView(shown, null)
    session.dispose()
    view.destroy()
  })
  const type = (insert: string, event = 'input.paste') =>
    view.dispatch({
      changes: { from: view.state.doc.length, insert },
      selection: { anchor: view.state.doc.length + insert.length },
      userEvent: event,
    })
  const text = () => view.state.doc.toString()
  return { a, b, view, open, type, text }
}

const stored = (id: string) => filesCollection.get(id)?.content

describe('text steps', () => {
  it('go back and forth in files the editor shows and those it left', () => {
    const { a, b, open, type, text } = start()
    type('one')
    type(' two')
    open(b)
    type('three')
    const { steps } = historySteps()
    expect(steps).toHaveLength(3)
    goToStep(steps[0])
    expect([stored(a), text()]).toEqual(['one', ''])
    open(a)
    expect(text()).toBe('one')
    goToStep(steps[2])
    expect([text(), stored(b)]).toEqual(['one two', 'three'])
  })

  it('join what is typed in one go', () => {
    const { a, view, type, text } = start()
    type('h', 'input.type')
    type('i', 'input.type')
    expect(historySteps().steps).toHaveLength(1)
    undoIn(view)
    expect(text()).toBe('')
    redoIn(view)
    expect(text()).toBe('hi')
    expect(historyDepths(a)).toEqual({ undo: 1, redo: 0 })
  })

  it('come back after another change took their place', () => {
    const { view, type, text } = start()
    type('one')
    type(' two')
    type(' three')
    undoIn(view)
    undoIn(view)
    type(' 2')
    const { steps } = historySteps()
    goToStep(steps[2])
    expect(text()).toBe('one two three')
    expect(view.state.selection.main.head).toBe(13)
    undoIn(view)
    expect(text()).toBe('one two')
    redoIn(view)
    expect(text()).toBe('one two three')
    goToStep(steps[3])
    expect(text()).toBe('one 2')
  })

  it('outlive the tab they were made in', () => {
    const { a, b, view, open, type, text } = start()
    type('one')
    type(' two')
    open(b)
    dropEditorState(a)
    open(a)
    expect(undoDepth(view.state)).toBe(0)
    undoIn(view)
    expect(text()).toBe('one')
    type('!')
    undoIn(view)
    undoIn(view)
    expect(text()).toBe('')
    redoIn(view)
    expect(text()).toBe('one')
    goToStep(historySteps().steps[1])
    expect(text()).toBe('one two')
  })

  it("follow the browser's own undo and redo", () => {
    const { a, view, type, text } = start()
    type('one')
    type(' two')
    undo(view)
    expect(historyDepths(a)).toEqual({ undo: 1, redo: 1 })
    redo(view)
    undo(view)
    goToStep(historySteps().steps[1])
    expect(text()).toBe('one two')
    undoIn(view)
    expect(text()).toBe('one')
  })

  it('go back past a file being deleted, and forward to it again', async () => {
    const { a, b, open, type } = start()
    type('one')
    type(' two')
    open(b)
    await archiveFile(a)
    flushHistory()
    const { steps } = historySteps()
    expect(steps).toHaveLength(3)
    goToStep(steps[0])
    expect(filesCollection.get(a)).toMatchObject({
      content: 'one',
      deletedAt: null,
    })
    goToStep(steps[2])
    expect(filesCollection.get(a)?.content).toBe('one two')
    expect(filesCollection.get(a)?.deletedAt).not.toBeNull()
  })

  it('keep what another page wrote in between', async () => {
    const { a, view, type, text } = start()
    type('one')
    await settleContentSave()
    await settleWrites()
    await withoutHistory(
      () =>
        filesCollection.update(a, (draft) => {
          draft.content = '> one'
          draft.writer = 'other-tab'
        }).isPersisted.promise,
    )
    expect(text()).toBe('> one')
    type(' two')
    undoIn(view)
    undoIn(view)
    expect(text()).toBe('> ')
    redoIn(view)
    expect(text()).toBe('> one')
  })
})
