import { history, redo, undo } from '@codemirror/commands'
import { EditorSelection, EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { describe, expect, it } from 'vitest'

import { languageExtension } from './language'

function xml(doc: string, from: number, to = from, vars = true) {
  return EditorState.create({
    doc,
    selection: EditorSelection.single(from, to),
    extensions: [languageExtension('xml', vars), history()],
  })
}

function type(state: EditorState, insert: string, userEvent = 'input.type') {
  return state.update(state.replaceSelection(insert), { userEvent }).state
}

describe('XML tag editing', () => {
  it('renames only the matching nested tag, even among identical names', () => {
    const doc = '<a><a a="a"><<a>></a><a/></a>'
    expect(type(xml(doc, 4, 5), 'ns:item').sliceDoc()).toBe(
      '<a><ns:item a="a"><<a>></ns:item><a/></a>',
    )
  })

  it('keeps the cursor in the closing tag as both names grow, with variables off', () => {
    const state = type(xml('<a>x</a>', 7, 7, false), 'b')
    expect(state.sliceDoc()).toBe('<ab>x</ab>')
    expect(state.selection.main.head).toBe(9)
    expect(type(state, 'c').sliceDoc()).toBe('<abc>x</abc>')
  })

  it('keeps the link after deleting the whole name from either side', () => {
    for (const from of [1, 6]) {
      const cleared = type(
        xml('<a>x</a>', from, from + 1),
        '',
        'delete.backward',
      )
      expect(cleared.sliceDoc()).toBe('<>x</>')
      expect(type(cleared, 'new').sliceDoc()).toBe('<new>x</new>')
    }
  })

  it('mirrors a pasted name in one undo step', () => {
    const view = new EditorView({ state: xml('<a>x</a>', 6, 7) })
    try {
      view.dispatch(view.state.replaceSelection('é:code'), {
        userEvent: 'input.paste',
      })
      expect(view.state.sliceDoc()).toBe('<é:code>x</é:code>')
      undo(view)
      expect(view.state.sliceDoc()).toBe('<a>x</a>')
      redo(view)
      expect(view.state.sliceDoc()).toBe('<é:code>x</é:code>')
    } finally {
      view.destroy()
    }
  })

  it('mirrors several edits without doubling edits to both ends', () => {
    const state = EditorState.create({
      doc: '<a><b></b><c></c></a>',
      extensions: [
        languageExtension('xml'),
        EditorState.allowMultipleSelections.of(true),
      ],
      selection: EditorSelection.create(
        [2, 5, 9, 16].map((pos) => EditorSelection.cursor(pos)),
      ),
    })
    expect(type(state, 'x').sliceDoc()).toBe('<ax><bx></bx><cx></cx></ax>')
  })

  it.each([
    ['<a>x</a>', 2, ' id="1"', '<a id="1">x</a>'],
    ['<a>x</a>', 3, 'a', '<a>ax</a>'],
    ['<a><a/></a>', 5, 'x', '<a><ax/></a>'],
    ['<a></b>', 2, 'x', '<ax></b>'],
    ['<a1></a2>', 2, 'x', '<ax1></a2>'],
    ['<a> <!-- <a> --> </a>', 11, 'x', '<a> <!-- <ax> --> </a>'],
  ] as const)(
    'leaves unrelated text alone in %s',
    (doc, pos, insert, expected) => {
      expect(type(xml(doc, pos), insert).sliceDoc()).toBe(expected)
    },
  )

  it('leaves structural replacements and non-XML files alone', () => {
    expect(type(xml('<a></a>', 1, 3), 'b>').sliceDoc()).toBe('<b></a>')
    const state = EditorState.create({
      doc: '<a></a>',
      extensions: languageExtension('txt'),
      selection: EditorSelection.single(2),
    })
    expect(type(state, 'x').sliceDoc()).toBe('<ax></a>')
  })
})
