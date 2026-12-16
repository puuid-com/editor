import { simplifySelection, undo, undoDepth } from '@codemirror/commands'
import {
  searchKeymap,
  selectNextOccurrence,
  selectSelectionMatches,
} from '@codemirror/search'
import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { editorExtensions } from './extensions'
import { fileIdField } from './file-id'
import { docLanguage } from './language'
import { searchCommands } from '#/components/app/search-commands'

describe('editor search and multiple selections', () => {
  let view: EditorView
  const text = 'order 1\norder 2\norder 3'

  beforeEach(() => {
    view = new EditorView({
      state: EditorState.create({
        doc: text,
        selection: { anchor: 0, head: 5 },
        extensions: [
          fileIdField,
          docLanguage.of('txt'),
          editorExtensions(
            {
              onParse: vi.fn(),
              onChange: vi.fn(),
              onCursor: vi.fn(),
              onPasteWhole: vi.fn(),
              keys: [],
            },
            new Map(),
            [],
            new Map(),
            0,
          ),
        ],
      }),
    })
  })

  afterEach(() => view.destroy())

  it('shows shortcuts for the commands CodeMirror actually binds', () => {
    for (const { command, shortcut } of searchCommands)
      expect(
        searchKeymap.find((binding) => binding.key === shortcut.key)?.run,
      ).toBe(command)
  })

  it('edits the chosen matches together and undoes them in one step', () => {
    expect(selectNextOccurrence(view)).toBe(true)
    expect(view.state.selection.ranges).toHaveLength(2)
    view.dispatch(view.state.replaceSelection('item'), {
      userEvent: 'input.type',
    })
    expect(view.state.doc.toString()).toBe('item 1\nitem 2\norder 3')
    expect(undoDepth(view.state)).toBe(1)
    expect(undo(view)).toBe(true)
    expect(view.state.doc.toString()).toBe(text)
  })

  it('returns to the original selection after selecting every occurrence', () => {
    view.dispatch({ selection: { anchor: 8, head: 13 } })
    expect(selectSelectionMatches(view)).toBe(true)
    expect(view.state.selection.ranges).toHaveLength(3)
    simplifySelection(view)
    expect(view.state.selection.ranges).toHaveLength(1)
    expect(view.state.selection.main).toMatchObject({ from: 8, to: 13 })
  })
})
