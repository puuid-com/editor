import { ensureSyntaxTree } from '@codemirror/language'
import { EditorState } from '@codemirror/state'
import { highlightTree, tagHighlighter } from '@lezer/highlight'
import { describe, expect, it } from 'vitest'

import { csvColumnTags, csvSupport } from './csv-language'

const columns = tagHighlighter(
  csvColumnTags.map((tag, i) => ({ tag, class: String(i) })),
)

/** Each coloured stretch with its column. */
function colored(state: EditorState) {
  const found: Array<[string, string]> = []
  const tree = ensureSyntaxTree(state, state.doc.length, 5000)
  if (tree)
    highlightTree(tree, columns, (from, to, column) =>
      found.push([state.sliceDoc(from, to), column]),
    )
  return found
}

const open = (doc: string) =>
  EditorState.create({ doc, extensions: csvSupport })

describe('csvSupport', () => {
  it('colours values by column', () => {
    expect(colored(open('a;b\n;2,5'))).toEqual([
      ['a', '0'],
      ['b', '1'],
      ['2,5', '1'],
    ])
  })

  it('keeps a quoted value in its column across lines', () => {
    expect(colored(open('a,"b, ""c""\nd,e",f\ng,h,i'))).toEqual([
      ['a', '0'],
      ['"b, ""c""', '1'],
      ['d,e"', '1'],
      ['f', '2'],
      ['g', '0'],
      ['h', '1'],
      ['i', '2'],
    ])
  })

  it('follows the delimiter as it changes', () => {
    const { state } = open('a;b').update({
      changes: { from: 1, to: 2, insert: '\t' },
    })
    expect(colored(state)).toEqual([
      ['a', '0'],
      ['b', '1'],
    ])
  })
})
