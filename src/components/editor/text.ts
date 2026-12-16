import type { Text } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'

// Saving, parsing and counting variables all read the same immutable text.
// Keep one joined string per pane so undo history never retains old copies.
const latest = new WeakMap<EditorView, { doc: Text; text: string }>()

export function editorText(view: EditorView) {
  const { doc } = view.state
  const cached = latest.get(view)
  if (cached?.doc === doc) return cached.text
  const text = doc.toString()
  latest.set(view, { doc, text })
  return text
}
