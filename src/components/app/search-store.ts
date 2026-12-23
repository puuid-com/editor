import { Store } from '@tanstack/store'

import { escapeRegExp } from './file-search'
import type { SearchTerms } from './file-search'
import { getView } from '#/components/editor/editor-store'
import { selectedText } from '#/components/editor/find'

/** The file in the editor, the open tabs, or every file and connected folder. */
export type SearchScope = 'file' | 'tabs' | 'all'

interface SearchState extends SearchTerms {
  /** The sidebar shows the search instead of the files. */
  shown: boolean
  /** Goes up each time the search is asked for, to focus its field. */
  asked: number
  scope: SearchScope
  /** Which files, as `*.xml, orders/`. */
  only: string
  /** Files whose matches are folded away. */
  folded: ReadonlySet<string>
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
})

export function updateSearch(changes: Partial<SearchState>) {
  searchStore.setState((state) => ({ ...state, ...changes }))
}

/**
 * Shows the search in the sidebar, for `changes` or else the text selected in
 * the editor, if any, or what was last searched.
 */
export function openSearch(
  changes?: Partial<SearchTerms & { scope: SearchScope }>,
) {
  const view = getView()
  const selected = view && !changes ? selectedText(view.state) : ''
  searchStore.setState((state) => ({
    ...state,
    ...(selected && {
      query: state.regexp ? escapeRegExp(selected) : selected,
    }),
    ...changes,
    shown: true,
    asked: state.asked + 1,
  }))
}

export const showFiles = () => updateSearch({ shown: false })
