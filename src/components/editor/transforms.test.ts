import { undo, history } from '@codemirror/commands'
import { EditorSelection, EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { afterEach, describe, expect, it } from 'vitest'

import { applyTransform, exampleText, transformGroups } from './transforms'
import { noticeStore } from '#/components/app/notice-store'

const views: Array<EditorView> = []
afterEach(() => views.splice(0).forEach((view) => view.destroy()))

function editor(doc: string, ...ranges: Array<[number, number]>) {
  const view = new EditorView({
    state: EditorState.create({
      doc,
      selection: EditorSelection.create(
        ranges.map(([from, to]) => EditorSelection.range(from, to)),
      ),
      extensions: [EditorState.allowMultipleSelections.of(true), history()],
    }),
  })
  views.push(view)
  return view
}

function run(view: EditorView, id: string) {
  for (const { scope, transforms } of transformGroups) {
    const transform = transforms.find((item) => item.id === id)
    if (transform) applyTransform(view, transform, scope)
  }
  return view.state.doc.toString()
}

const selected = ({ state }: EditorView) =>
  state.selection.ranges.map(({ from, to }) => state.sliceDoc(from, to))

describe('applyTransform', () => {
  it('has a different id for every transform', () => {
    const ids = transformGroups.flatMap((g) => g.transforms.map((x) => x.id))
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('rewrites every selection in one undo step and keeps them selected', () => {
    const view = editor('order_id, x, ship_date', [0, 8], [13, 22])
    expect(run(view, 'camel-case')).toBe('orderId, x, shipDate')
    expect(selected(view)).toEqual(['orderId', 'shipDate'])
    undo(view)
    expect(view.state.doc.toString()).toBe('order_id, x, ship_date')
  })

  it('takes the word at the cursor when nothing is selected', () => {
    const view = editor('select name', [8, 8])
    expect(run(view, 'uppercase')).toBe('select NAME')
    expect(selected(view)).toEqual(['NAME'])
  })

  it('takes one word once for two cursors in it', () => {
    expect(run(editor('name', [1, 1], [3, 3]), 'uppercase')).toBe('NAME')
  })

  it('takes the whole file when nothing is selected, keeping its last line break', () => {
    const view = editor('a\nb\n', [0, 0])
    expect(run(view, 'sql-list')).toBe("'a',\n'b'\n")
    expect(view.state.selection.main.empty).toBe(true)
  })

  it('sorts the whole lines a selection touches, not the one it ends before', () => {
    expect(run(editor('x\ncc\nbb\naa', [3, 8]), 'sort-lines')).toBe(
      'x\nbb\ncc\naa',
    )
  })

  it('asks for a selection when no word is at the cursor', () => {
    expect(run(editor('a\n\n', [2, 2]), 'uppercase')).toBe('a\n\n')
    expect(noticeStore.state?.message).toContain('Select the text')
  })

  it('leaves the text alone when it cannot be decoded', () => {
    expect(run(editor('100%', [0, 4]), 'url-decode')).toBe('100%')
    expect(noticeStore.state?.message).toContain('Decode from a URL')
  })
})

describe('examples', () => {
  const transforms = transformGroups.flatMap((group) => group.transforms)

  it.each(transforms)('$id does what its example shows', (transform) => {
    const [before, after] = transform.example
    const result = transform.apply(before)
    if (transform.id === 'shuffle-lines')
      expect(result?.split('\n').sort()).toEqual(after.split('\n').sort())
    else expect(result).toBe(after)
  })

  it('show line breaks and outer spaces', () => {
    const text = (id: string) =>
      exampleText(transforms.find((x) => x.id === id)!)
    expect(text('blank-lines')).toBe('a ↵ ↵ b → a ↵ b')
    expect(text('trim-lines')).toBe('··a·· → a')
  })
})
