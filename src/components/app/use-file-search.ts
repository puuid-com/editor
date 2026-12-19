import { isNull, useLiveQuery } from '@tanstack/react-db'
import { useDebouncedValue } from '@tanstack/react-pacer'
import { useQueries } from '@tanstack/react-query'
import type { UseQueryResult } from '@tanstack/react-query'
import { useSelector } from '@tanstack/react-store'
import { useEffect, useMemo, useRef, useState } from 'react'

import SearchWorker from './file-search.worker?worker&inline'
import { searchResponder } from './file-search'
import type { SearchReply, SearchSources, SearchTerms } from './file-search'
import { searchFolderQuery, searchSources } from './search-folders'
import type { FolderContents, SearchScope } from './search-folders'
import { desktop } from '#/lib/desktop'
import { rootsStore } from '#/lib/store/disk'
import { filesCollection } from '#/lib/store/files'

function combineFolders(queries: Array<UseQueryResult<FolderContents>>) {
  return {
    contents: queries.flatMap((q) => (q.data ? [q.data] : [])),
    pending: queries.some((q) => q.isFetching),
    skipped: queries.some((q) => q.isError || q.data?.skipped),
  }
}

export function useFileSearch(
  scope: SearchScope,
  { query, matchCase, wholeWord }: SearchTerms,
) {
  const [debounced] = useDebouncedValue(query, { wait: 500 })
  const roots = useSelector(rootsStore, (state) => state)
  // Includes closed browser files and the latest edits in disk-backed tabs.
  const { data: rows } = useLiveQuery({
    queryKey: ['workspace-search-files'],
    query: (q) =>
      q
        .from({ file: filesCollection })
        .where(({ file }) => isNull(file.deletedAt))
        .orderBy(({ file }) => file.order, 'asc')
        .select(({ file }) => ({
          id: file.id,
          name: file.name,
          closed: file.closed,
          folderId: file.folderId,
          content: file.content,
          location: file.location,
        })),
  })
  const enabled = !!debounced
  const openRoots = useMemo(
    () =>
      scope === 'tabs'
        ? new Set(
            rows.flatMap((row) =>
              !row.closed && row.location ? [row.location.rootId] : [],
            ),
          )
        : null,
    [scope, rows],
  )
  const folders = useQueries({
    queries: roots
      .filter(
        (root) =>
          root.access === 'granted' && (!openRoots || openRoots.has(root.id)),
      )
      .map((root) => ({
        ...searchFolderQuery(root, scope),
        enabled,
      })),
    combine: combineFolders,
  })
  const sources = useMemo(
    () =>
      enabled ? searchSources(scope, rows, roots, folders.contents) : null,
    [enabled, scope, rows, roots, folders.contents],
  )
  // Cancel stale disk reads while waiting for the new term to settle.
  const { reply, failed } = useSearchWorker(sources, {
    query: query === debounced ? query : '',
    matchCase,
    wholeWord,
  })
  return {
    failed,
    results: reply?.results,
    pending: !reply || reply.pending || folders.pending,
    skipped:
      reply?.skipped ||
      folders.skipped ||
      (scope === 'all' && roots.some((root) => root.access !== 'granted')),
  }
}

interface Search {
  send: (message: SearchSources | SearchTerms) => void
  stop: () => void
}

function startSearch(
  onReply: (reply: SearchReply) => void,
  onError: () => void,
): Search {
  if (desktop()) {
    // The app's handles only read files in the page. Each reply is a copy, as
    // from a worker, since the search keeps adding to its results.
    const send = searchResponder((reply) => onReply(structuredClone(reply)))
    return { send, stop: () => send({ files: [], disk: [] }) }
  }
  const worker = new SearchWorker()
  worker.onmessage = ({ data }: MessageEvent<SearchReply>) => onReply(data)
  worker.onerror = onError
  return {
    send: (message) => worker.postMessage(message),
    stop: () => worker.terminate(),
  }
}

/** Searches `sources` in a worker, which keeps the text between keystrokes. */
function useSearchWorker(
  sources: SearchSources | null,
  { query, matchCase, wholeWord }: SearchTerms,
) {
  const running = useRef<Search | null>(null)
  const [reply, setReply] = useState<
    (SearchReply & { sources: SearchSources }) | null
  >(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!sources) return
    // Send the text once per snapshot. Keystrokes send only the search terms.
    let search: Search
    try {
      search = startSearch(
        (data) => {
          setFailed(false)
          setReply({ ...data, sources })
        },
        () => setFailed(true),
      )
    } catch {
      setFailed(true)
      return
    }
    running.current = search
    search.send(sources)
    return () => {
      search.stop()
      running.current = null
    }
  }, [sources])
  useEffect(() => {
    running.current?.send({ query, matchCase, wholeWord })
  }, [sources, query, matchCase, wholeWord])
  return {
    failed,
    reply:
      reply?.sources === sources &&
      reply.query === query &&
      reply.matchCase === matchCase &&
      reply.wholeWord === wholeWord
        ? reply
        : null,
  }
}
