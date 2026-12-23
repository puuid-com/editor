import { EditorState } from '@codemirror/state'

import { m } from '#/paraglide/messages'

/** Use the app's words in CodeMirror's line panel and what it reads aloud. */
export function searchPhrases() {
  return EditorState.phrases.of({
    'Go to line': m.edit_line(),
    go: m.search_go(),
    close: m.palette_hint_close(),
    'current match': m.search_current(),
    'on line': m.search_on_line(),
    'replaced match on line $': m.search_replaced_line({ line: '$' }),
    'replaced $ matches': m.search_replaced({ count: '$' }),
  })
}
