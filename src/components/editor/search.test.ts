import { simplifySelection, undo, undoDepth } from '@codemirror/commands'
import {
  closeSearchPanel,
  findNext,
  replaceAll,
  selectNextOccurrence,
  selectSelectionMatches,
} from '@codemirror/search'
import { EditorState } from '@codemirror/state'
import { EditorView, runScopeHandlers } from '@codemirror/view'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { editorExtensions } from './extensions'
import { fileIdField } from './file-id'
import { findKeymap, findPanels, keepFind, openFind } from './find'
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

  it('shows shortcuts for the commands the editor actually binds', () => {
    for (const { command, shortcut } of searchCommands)
      expect(
        findKeymap.find((binding) => binding.key === shortcut.key)?.run,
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

  describe('find bar', () => {
    const panel = () => findPanels.state[0]
    const info = () => {
      const { count, current } = panel().info.state
      return { count, current }
    }
    const selected = () => view.state.selection.main

    it('opens on the selected text and counts every match', () => {
      openFind(view)
      expect(findPanels.state).toHaveLength(1)
      expect(panel().info.state.query.search).toBe('order')
      expect(info()).toEqual({ count: 3, current: 1 })
      findNext(view)
      expect(info()).toEqual({ count: 3, current: 2 })
      closeSearchPanel(view)
      expect(findPanels.state).toHaveLength(0)
    })

    it('goes to the first match as you type, from where the search began', () => {
      view.dispatch({ selection: { anchor: 9 } })
      openFind(view)
      panel().search({ search: 'r' })
      expect(selected()).toMatchObject({ from: 9, to: 10 })
      panel().search({ search: 'order 3' })
      expect(selected()).toMatchObject({ from: 16, to: 23 })
      panel().search({ search: 'o' })
      expect(selected()).toMatchObject({ from: 16, to: 17 })
      panel().search({ search: 'order 1' })
      expect(selected()).toMatchObject({ from: 0, to: 7 })
      panel().search({ search: 'absent' })
      expect(info()).toEqual({ count: 0, current: 0 })
    })

    it('reads expressions, and backslashes in plain text as they are', () => {
      openFind(view)
      panel().search({ search: '\\d$', regexp: true })
      expect(info().count).toBe(3)
      panel().search({ search: '(' })
      expect(panel().info.state.query.valid).toBe(false)
      panel().search({ search: '\\n', regexp: false })
      expect(info().count).toBe(0)
    })

    it('replaces every match in one step, and recounts', () => {
      openFind(view)
      panel().search({ search: 'order (\\d)', regexp: true, replace: '#$1' })
      expect(replaceAll(view)).toBe(true)
      expect(view.state.doc.toString()).toBe('#1\n#2\n#3')
      expect(info().count).toBe(0)
      undo(view)
      expect(view.state.doc.toString()).toBe(text)
      expect(info().count).toBe(3)
    })

    it('closes with one Escape on a match, after the other cursors go', () => {
      const escape = () =>
        runScopeHandlers(
          view,
          new KeyboardEvent('keydown', { key: 'Escape' }),
          'editor',
        )
      openFind(view)
      findNext(view)
      escape()
      expect(findPanels.state).toHaveLength(0)
      expect(selected()).toMatchObject({ from: 8, to: 13 })

      openFind(view)
      selectSelectionMatches(view)
      escape()
      expect(view.state.selection.ranges).toHaveLength(1)
      expect(findPanels.state).toHaveLength(1)
      escape()
      expect(findPanels.state).toHaveLength(0)
    })

    it('stays open on the same search when another file takes the editor', () => {
      const other = view.state.update({
        changes: { from: 0, to: text.length, insert: 'an order' },
        selection: { anchor: 0 },
      }).state
      const first = view.state
      openFind(view)
      panel().search({ search: 'order', regexp: false })
      const show = (state: EditorState) =>
        keepFind(view, () => {
          view.setState(state)
          return true
        })
      show(other)
      expect(findPanels.state).toHaveLength(1)
      expect(info().count).toBe(1)
      closeSearchPanel(view)
      show(first)
      expect(findPanels.state).toHaveLength(0)
    })
  })
})
