import { Store } from '@tanstack/store'

import { escapeRegExp } from './file-search'
import { closeHistory } from './history-panel'
import type { SearchTerms } from './file-search'
import { getView } from '#/components/editor/editor-store'
import { selectedText } from '#/components/editor/find'

/** The file in the editor, the open tabs, or every file and connected folder. */
export type SearchScope = 'file' | 'tabs' | 'all'

interface Search extends SearchTerms {
  /** The sidebar shows the search instead of the files. */
  shown: boolean
  scope: SearchScope
  /** Which files, as `*.xml, orders/`. */
  only: string
  /** Files whose matches are folded away. */
  folded: ReadonlySet<string>
}

interface SearchState extends Search {
  /** Goes up when the search is asked for, until its field has the focus. */
  asked: number
  /**
   * While the search lists what the find bar finds, what it was before, to go
   * back to once the bar closes. Null when it's on its own.
   */
  before: Search | null
}

export const searchStore = new Store<SearchState>({
  shown: false,
  asked: 0,
  query: '',
  matchCase: false,
  wholeWord: false,
  regexp: false,
  scope: 'all',
  only: '',
  folded: new Set<string>(),
  before: null,
})

/** Changes the search from its own fields: it no longer follows the find bar. */
export function updateSearch(changes: Partial<Search>) {
  searchStore.setState((state) => ({ ...state, ...changes, before: null }))
}

export function foldFiles(folded: ReadonlySet<string>) {
  searchStore.setState((state) => ({ ...state, folded }))
}

/** The search's field took the focus it was asked for. */
export function searchFocused() {
  searchStore.setState((state) => ({ ...state, asked: 0 }))
}

/**
 * Shows the search in the sidebar, for `changes` or else the text selected in
 * the editor, if any, or what was last searched. One that followed the find
 * bar keeps its text, in the files it was for before.
 */
export function openSearch(
  changes?: Partial<SearchTerms & { scope: SearchScope }>,
) {
  const view = getView()
  closeHistory()
  searchStore.setState(({ before, ...state }) => {
    const selected = view && !changes && !before ? selectedText(view.state) : ''
    return {
      ...state,
      ...(before && { scope: before.scope, only: before.only }),
      ...(selected && {
        query: state.regexp ? escapeRegExp(selected) : selected,
      }),
      ...changes,
      shown: true,
      asked: state.asked + 1,
      before: null,
    }
  })
}

/** Goes back to the files in the sidebar. */
export function showFiles() {
  closeHistory()
  searchStore.setState((state) => ({
    ...state,
    ...state.before,
    before: null,
    shown: false,
  }))
}

/**
 * Lists what the find bar finds in the sidebar, unless a search of other files
 * is there. Returns whether it does.
 */
export function followFind(terms: SearchTerms) {
  searchStore.setState((state) => {
    if (state.before) return { ...state, ...terms }
    if (state.shown && state.scope !== 'file') return state
    const { asked: _asked, before: _before, ...before } = state
    return {
      ...state,
      ...terms,
      before,
      shown: true,
      scope: 'file',
      only: '',
      folded: new Set(),
    }
  })
  return searchStore.state.before !== null
}

/** Keeps the list on what the find bar finds, if it follows it. */
export function updateFollowed(terms: SearchTerms) {
  searchStore.setState((state) =>
    state.before ? { ...state, ...terms } : state,
  )
}

/** The find bar closed: back to what the sidebar showed. Returns whether the list was its own. */
export function stopFollowing() {
  const { before } = searchStore.state
  if (before)
    searchStore.setState((state) => ({ ...state, ...before, before: null }))
  return before !== null
}
