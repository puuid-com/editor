import { ensureSyntaxTree, syntaxTree } from '@codemirror/language'
import { Annotation, EditorState, StateField } from '@codemirror/state'
import type { TextChange } from '#/lib/xml/edit'
import type { Tree } from '@lezer/common'

interface Pair {
  from: number
  to: number
  other: number
}

// After backspacing the whole name, neither <> nor </> has a TagName.
// Keep the last edited pair until the next edit so typing can resume there.
const edited = Annotation.define<Array<Pair>>()
const recent = StateField.define<Array<Pair>>({
  create: () => [],
  update(previous, tr) {
    if (!tr.docChanged) return previous
    return (tr.annotation(edited) ?? []).map(({ from, to, other }) => ({
      from: tr.changes.mapPos(from),
      to: tr.changes.mapPos(to, 1),
      other: tr.changes.mapPos(other),
    }))
  },
})

function pairAt(tree: Tree, state: EditorState, pos: number): Pair | null {
  let name = tree.resolveInner(pos, 1)
  if (name.name !== 'TagName') name = tree.resolveInner(pos, -1)
  if (name.name !== 'TagName') return null
  const tag = name.parent
  const element = tag?.parent
  if (!tag || element?.name !== 'Element') return null
  const opening = tag.name === 'OpenTag'
  if (!opening && tag.name !== 'CloseTag') return null
  const match = opening ? element.lastChild : element.firstChild
  if (match?.name !== (opening ? 'CloseTag' : 'OpenTag')) return null
  const other = match.getChild('TagName')
  if (
    !other ||
    state.sliceDoc(name.from, name.to) !== state.sliceDoc(other.from, other.to)
  )
    return null
  return { from: name.from, to: name.to, other: other.from }
}

/** Mirror only direct name edits, in the original transaction for undo and selection mapping. */
const sync = EditorState.transactionFilter.of((tr) => {
  if (
    !tr.docChanged ||
    !(
      tr.isUserEvent('input.type') ||
      tr.isUserEvent('input.paste') ||
      tr.isUserEvent('delete')
    )
  )
    return tr

  const state = tr.startState
  const changes: Array<TextChange> = []
  const pairs: Array<Pair> = []
  let tree = syntaxTree(state)
  let triedFullTree = false
  tr.changes.iterChanges((from, to, _newFrom, _newTo, text) => {
    if (text.lines > 1) return
    const insert = text.toString()
    if (!/^[\p{L}\p{N}\p{M}_.:·-]*$/u.test(insert)) return
    let pair =
      state.field(recent).find((p) => from >= p.from && to <= p.to) ??
      pairAt(tree, state, from)
    if (
      !pair &&
      !triedFullTree &&
      tree.length < state.doc.length &&
      (from >= tree.length ||
        tree.resolveInner(from, 1).name === 'TagName' ||
        tree.resolveInner(from, -1).name === 'TagName')
    ) {
      triedFullTree = true
      tree = ensureSyntaxTree(state, state.doc.length, 50) ?? tree
      pair = pairAt(tree, state, from)
    }
    if (!pair || to > pair.to) return
    const offset = pair.other - pair.from
    // Two cursors may already be editing both names.
    if (tr.changes.touchesRange(pair.other, pair.to + offset)) return
    changes.push({ from: from + offset, to: to + offset, insert })
    pairs.push(pair)
  })
  return changes.length ? [tr, { changes, annotations: edited.of(pairs) }] : tr
})

export const syncXmlTags = [recent, sync]
