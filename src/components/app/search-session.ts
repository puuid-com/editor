import { Store } from '@tanstack/store'

import { searchPattern } from './file-search'
import type {
  SearchEntry,
  SearchGroup,
  SearchMessage,
  SearchReply,
  SearchTerms,
} from './file-search'

export interface SearchResults {
  /** Each file's matches, by the id of its entry. */
  groups: ReadonlyMap<string, SearchGroup>
  pending: boolean
  skipped: boolean
  limited: boolean
  /** The search itself couldn't run. */
  failed: boolean
}

/** What looks through the files: a worker, or the page in the desktop app. */
export interface Searcher {
  send: (message: SearchMessage) => void
  stop: () => void
}

const nothing: SearchResults = {
  groups: new Map(),
  pending: false,
  skipped: false,
  limited: false,
  failed: false,
}

function sameEntry(a: SearchEntry, b: SearchEntry) {
  return (
    a.name === b.name &&
    a.fileId === b.fileId &&
    a.handle === b.handle &&
    a.content === b.content
  )
}

const sameTerms = (a: SearchTerms, b: SearchTerms) =>
  a.query === b.query &&
  a.matchCase === b.matchCase &&
  a.wholeWord === b.wholeWord &&
  a.regexp === b.regexp

/**
 * A search that stays on screen while files change. It sends the searcher
 * only what changed, and keeps the last results until the next ones are in.
 */
export function createSearchSession(
  start: (
    onReply: (reply: SearchReply) => void,
    onError: () => void,
  ) => Searcher,
) {
  const results = new Store<SearchResults>(nothing)
  let searcher: Searcher | null = null
  let sent = new Map<string, SearchEntry>()
  let terms: SearchTerms | null = null
  let run = 0
  /** The run the groups on screen come from. */
  let shown = 0

  const stop = () => {
    searcher?.stop()
    searcher = null
    sent = new Map()
    terms = null
  }

  const fail = () => {
    stop()
    results.setState(() => ({ ...nothing, failed: true }))
  }

  const onReply = (reply: SearchReply) => {
    if (reply.run !== run) return
    results.setState((previous) => {
      const groups = new Map(shown === run ? previous.groups : [])
      for (const group of reply.groups) {
        if (group.hits.length) groups.set(group.id, group)
        else groups.delete(group.id)
      }
      return {
        groups,
        pending: reply.pending,
        skipped: reply.skipped,
        limited: reply.limited,
        failed: false,
      }
    })
    shown = run
  }

  return {
    results,
    stop,
    /** Searches `entries` for `next`. Neither has to be new. */
    update(entries: ReadonlyArray<SearchEntry>, next: SearchTerms) {
      if (!next.query || !searchPattern(next)) {
        stop()
        results.setState(() => nothing)
        return
      }
      const newTerms = !terms || !sameTerms(terms, next)
      // Still busy with the last terms, maybe for long: start over instead
      // of waiting for it.
      if (newTerms && results.state.pending) stop()
      try {
        searcher ??= start(onReply, fail)
        const ids = new Set(entries.map((entry) => entry.id))
        const removed = [...sent.keys()].filter((id) => !ids.has(id))
        const changed = entries.filter((entry) => {
          const previous = sent.get(entry.id)
          return !previous || !sameEntry(previous, entry)
        })
        sent = new Map(entries.map((entry) => [entry.id, entry]))
        if (changed.length || removed.length)
          searcher.send({ changed, removed })
        if (newTerms) searcher.send({ run: ++run, terms: next })
        terms = next
        if (newTerms || changed.length)
          results.setState((previous) => ({ ...previous, pending: true }))
      } catch (error) {
        console.error('Could not start the search', error)
        fail()
      }
    },
  }
}
