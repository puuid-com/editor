import {
  SearchQuery,
  closeSearchPanel,
  getSearchQuery,
  openSearchPanel,
  search,
  searchKeymap,
  searchPanelOpen,
  setSearchQuery,
} from '@codemirror/search'
import { EditorSelection } from '@codemirror/state'
import { EditorView, runScopeHandlers } from '@codemirror/view'
import { Store } from '@tanstack/store'
import type { EditorState } from '@codemirror/state'
import type { KeyBinding, Panel, ViewUpdate } from '@codemirror/view'

import { escapeRegExp } from '#/components/app/file-search'
import { shortcuts } from '#/lib/shortcuts'

// Find and replace in one file. CodeMirror searches and highlights; this adds
// the count, the marks along the scrollbar and a bar of the app's own, which
// `FindBar` draws into each panel.

/** Counting stops here, and the bar says there are more. */
const COUNT_LIMIT = 50_000
/** Past this many characters, counting waits for a pause in typing. */
const LARGE = 300_000
/** The most cursors CodeMirror places at once. */
export const CURSOR_LIMIT = 1000

type FindTerms = Pick<
  SearchQuery,
  'search' | 'replace' | 'caseSensitive' | 'wholeWord' | 'regexp'
>

interface FindInfo {
  query: SearchQuery
  /** How many matches the file has. */
  count: number
  /** There are more than `count`. */
  more: boolean
  /** Which match is selected, from 1, or 0 when none is. */
  current: number
  /** Goes up each time the bar is asked for, to focus its field. */
  asked: number
}

/** Kept from file to file, like the bar itself. */
export const findPrefs = new Store({
  replacing: false,
  /** The bar expanded the sidebar for its list, to collapse again with it. */
  expanded: false,
})
export function setFindPrefs(changes: Partial<typeof findPrefs.state>) {
  findPrefs.setState((prefs) => ({ ...prefs, ...changes }))
}
let lastQuery = new SearchQuery({ search: '', literal: true })

/** The bars on screen, one at most for each editor. */
export const findPanels = new Store<ReadonlyArray<FindPanel>>([])

/** The selected text, when it's short and on one line, to search for. */
export function selectedText({ selection, doc }: EditorState) {
  const { from, to } = selection.main
  if (from === to || to - from > 200 || to > doc.lineAt(from).to) return ''
  return doc.sliceString(from, to)
}

let panels = 0

export class FindPanel implements Panel {
  readonly key = ++panels
  readonly top = true
  readonly dom = document.createElement('div')
  readonly info: Store<FindInfo>
  private readonly marks = document.createElement('div')
  private matches: Array<{ from: number; to: number }> = []
  private timer: ReturnType<typeof setTimeout> | undefined
  /** Where typing in the field searches from. */
  private origin: number

  constructor(readonly view: EditorView) {
    this.origin = view.state.selection.main.from
    this.info = new Store<FindInfo>({
      query: getSearchQuery(view.state),
      count: 0,
      more: false,
      current: 0,
      asked: 0,
    })
    this.dom.className = 'cm-find'
    this.dom.addEventListener('keydown', (event) => {
      if (runScopeHandlers(view, event, 'search-panel')) event.preventDefault()
    })
    this.marks.className = 'cm-find-marks'
    this.marks.ariaHidden = 'true'
  }

  mount() {
    this.view.dom.appendChild(this.marks)
    findPanels.setState((all) => [...all, this])
    this.count()
  }

  destroy() {
    clearTimeout(this.timer)
    this.marks.remove()
    findPanels.setState((all) => all.filter((panel) => panel !== this))
  }

  update(update: ViewUpdate) {
    const query = getSearchQuery(update.state)
    const changed = !query.eq(this.info.state.query)
    if (changed) {
      lastQuery = query
      this.info.setState((info) => ({ ...info, query }))
    }
    if (update.docChanged) this.origin = update.changes.mapPos(this.origin)
    if (
      update.selectionSet &&
      !update.transactions.some((tr) => tr.isUserEvent('select.search.typed'))
    )
      this.origin = update.state.selection.main.from
    if (changed || update.docChanged) {
      clearTimeout(this.timer)
      if (update.state.doc.length > LARGE)
        this.timer = setTimeout(() => this.count(), 150)
      else this.count()
    } else {
      if (update.selectionSet) this.locate()
      if (update.geometryChanged) this.drawMarks()
    }
  }

  /** Changes what's searched for, and goes to the first match from where the search began. */
  search(terms: Partial<FindTerms>) {
    const { view } = this
    const query = queryWith(getSearchQuery(view.state), terms)
    view.dispatch({ effects: setSearchQuery.of(query) })
    if (!query.valid || Object.keys(terms).join() === 'replace') return
    const { state } = view
    const from = Math.min(this.origin, state.doc.length)
    const match =
      firstMatch(query, state, from) ?? firstMatch(query, state, 0, from)
    if (!match) return
    view.dispatch({
      selection: EditorSelection.single(match.from, match.to),
      effects: scrollToMatch(match),
      userEvent: 'select.search.typed',
    })
  }

  focus() {
    this.info.setState((info) => ({ ...info, asked: info.asked + 1 }))
  }

  private count() {
    const { state } = this.view
    const query = getSearchQuery(state)
    const matches: Array<{ from: number; to: number }> = []
    let more = false
    if (query.valid) {
      const cursor = query.getCursor(state)
      for (let next = cursor.next(); !next.done; next = cursor.next()) {
        const { from, to } = next.value
        if (from === to) continue
        if (matches.length === COUNT_LIMIT) {
          more = true
          break
        }
        matches.push({ from, to })
      }
    }
    this.matches = matches
    this.locate(more)
    this.drawMarks()
  }

  /** Finds which match is selected. */
  private locate(more = this.info.state.more) {
    const { from, to } = this.view.state.selection.main
    const { matches } = this
    let low = 0
    let high = matches.length
    while (low < high) {
      const middle = (low + high) >> 1
      if (matches[middle].from < from) low = middle + 1
      else high = middle
    }
    const at = matches.at(low)
    const current = low < matches.length && at?.from === from && at.to === to
    this.info.setState((info) => ({
      ...info,
      count: matches.length,
      more,
      current: current ? low + 1 : 0,
    }))
  }

  /** Marks where the matches are along the whole file, over its scrollbar. */
  private drawMarks() {
    this.view.requestMeasure({
      key: this,
      read: (view) => {
        const { scrollDOM, documentPadding } = view
        const { clientHeight, scrollHeight, offsetTop } = scrollDOM
        const scale = clientHeight / Math.max(scrollHeight, 1)
        const tops = new Set<number>()
        for (const { from } of this.matches) {
          if (from > view.state.doc.length) break
          const block = view.lineBlockAt(from)
          // Wrapped lines are tall, and a minified file is a single one.
          const within = block.length
            ? ((from - block.from) / block.length) *
              Math.max(0, block.height - view.defaultLineHeight)
            : 0
          const top = (documentPadding.top + block.top + within) * scale
          tops.add(Math.round(top / 3) * 3)
        }
        return { tops, offsetTop, clientHeight }
      },
      write: ({ tops, offsetTop, clientHeight }) => {
        this.marks.style.top = `${offsetTop}px`
        this.marks.style.height = `${clientHeight}px`
        this.marks.replaceChildren(
          ...Array.from(tops, (top) => {
            const mark = document.createElement('div')
            mark.style.top = `${top}px`
            return mark
          }),
        )
      },
    })
  }
}

function queryWith(query: SearchQuery, terms: Partial<FindTerms>) {
  const { search: text, replace, caseSensitive, wholeWord, regexp } = query
  const next = {
    search: text,
    replace,
    caseSensitive,
    wholeWord,
    regexp,
    ...terms,
  }
  // Backslashes are what they look like, but in an expression.
  return new SearchQuery({ ...next, literal: !next.regexp })
}

function firstMatch(
  query: SearchQuery,
  state: EditorState,
  from: number,
  to?: number,
) {
  const cursor = query.getCursor(state, from, to)
  for (let next = cursor.next(); !next.done; next = cursor.next())
    if (next.value.from < next.value.to) return next.value
}

const scrollToMatch = ({ from, to }: { from: number; to: number }) =>
  EditorView.scrollIntoView(EditorSelection.range(from, to), {
    xMargin: 80,
    yMargin: 60,
  })

/** Selects a match found by the search in files, with the lines around it in sight. */
export function selectFound(view: EditorView, from: number, to: number) {
  view.dispatch({
    selection: { anchor: from, head: to },
    effects: EditorView.scrollIntoView(from, { y: 'center', xMargin: 80 }),
    userEvent: 'select.search',
  })
}

/** The bar in `view`, if it's open. */
const panelOf = (view: EditorView) =>
  findPanels.state.find((panel) => panel.view === view)

/** Opens the bar, or goes back to it, for the selected text or the last search. */
export function openFind(view: EditorView) {
  const selected = selectedText(view.state)
  const open = searchPanelOpen(view.state)
  const query = open ? getSearchQuery(view.state) : lastQuery
  if (!open) openSearchPanel(view)
  view.dispatch({
    effects: setSearchQuery.of(
      queryWith(
        query,
        selected
          ? { search: query.regexp ? escapeRegExp(selected) : selected }
          : {},
      ),
    ),
  })
  panelOf(view)?.focus()
  return true
}

export function openReplace(view: EditorView) {
  setFindPrefs({ replacing: true })
  return openFind(view)
}

/**
 * Runs `openFile`, which puts another file in `view`, with the bar staying as
 * it is: open on the same search, or closed.
 */
export function keepFind(view: EditorView, openFile: () => boolean) {
  const open = searchPanelOpen(view.state)
  if (!openFile()) return false
  if (open) {
    const query = lastQuery
    if (!searchPanelOpen(view.state)) openSearchPanel(view)
    view.dispatch({ effects: setSearchQuery.of(query) })
  } else closeSearchPanel(view)
  return true
}

/** Closes the bar from the text, once several cursors are back to one. */
const closeFind = (view: EditorView) =>
  view.state.selection.ranges.length === 1 && closeSearchPanel(view)

const scope = 'editor search-panel'

/** CodeMirror's search keys, with the app's bar behind ⌘F. */
export const findKeymap: ReadonlyArray<KeyBinding> = [
  { key: shortcuts.find.key, run: openFind, scope },
  { key: shortcuts.replace.key, run: openReplace, scope, preventDefault: true },
  { key: 'Escape', run: closeFind },
  { key: 'Escape', run: closeSearchPanel, scope: 'search-panel' },
  ...searchKeymap.filter(
    ({ key }) => key !== shortcuts.find.key && key !== 'Escape',
  ),
]

export const findInFile = () =>
  search({
    top: true,
    literal: true,
    createPanel: (view) => new FindPanel(view),
    scrollToMatch: (range) => scrollToMatch(range),
  })
