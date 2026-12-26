import { foldAll, foldEffect, unfoldAll } from '@codemirror/language'

import { fileIdField } from './file-id'
import { parseEditor } from './parse'
import { sessionStore, setCollapsed } from '#/lib/store/session'
import { allElements } from '#/lib/xml/locate'
import { isElement } from '#/lib/xml/model'
import type { EditorView } from '@codemirror/view'

/** Fold both representations, including branches hidden by a folded parent. */
export function foldFile(view: EditorView, collapse: boolean) {
  const id = view.state.field(fileIdField)
  if (collapse) {
    const { nodes, root } = parseEditor(view)
    const paths = allElements(nodes)
      .filter((el) => el.depth === 0 || el.children.some(isElement))
      .map((el) => el.path)
    setCollapsed(id, paths, true)
    // The stock line-based command misses compact XML and opening tags
    // split across lines. Use the parsed bounds when they are available.
    if (root && root.closeFrom !== null && root.closeFrom > root.openTo)
      view.dispatch({
        effects: foldEffect.of({ from: root.openTo, to: root.closeFrom }),
      })
    else foldAll(view)
  } else {
    setCollapsed(id, sessionStore.state.collapsed[id] ?? [], false)
    unfoldAll(view)
  }
}
