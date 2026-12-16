import { EditorState } from '@codemirror/state'
import { ViewPlugin } from '@codemirror/view'

import { m } from '#/paraglide/messages'

/** Use the app's labels in CodeMirror's find and line panels. */
export function searchPhrases() {
  return EditorState.phrases.of({
    'Go to line': m.edit_line(),
    go: m.search_go(),
    Find: m.search_find(),
    Replace: m.search_replace(),
    next: m.search_next(),
    previous: m.search_previous(),
    all: m.search_all(),
    'match case': m.find_match_case(),
    regexp: m.search_regexp(),
    'by word': m.find_word(),
    replace: m.search_replace(),
    'replace all': m.search_replace_all(),
    close: m.palette_hint_close(),
  })
}

/**
 * Stops the browser from offering past entries in the find and replace
 * fields. CodeMirror names them `search` and `replace`, which browsers key
 * their form history on. Runs on focus because the panel focuses its field
 * right after it mounts.
 */
export const searchNoAutofill = ViewPlugin.define((view) => {
  const onFocus = (event: FocusEvent) => {
    const panel = (event.target as HTMLElement).closest('.cm-search')
    if (!panel) return
    for (const input of panel.querySelectorAll('input')) {
      input.autocomplete = 'off'
      input.removeAttribute('name')
    }
  }
  view.dom.addEventListener('focusin', onFocus, true)
  return {
    destroy: () => view.dom.removeEventListener('focusin', onFocus, true),
  }
})
