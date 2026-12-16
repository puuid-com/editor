import { isNull, useLiveQuery } from '@tanstack/react-db'
import { useDebouncedValue } from '@tanstack/react-pacer'
import { useQueries } from '@tanstack/react-query'
import type { UseQueryResult } from '@tanstack/react-query'
import { useSelector } from '@tanstack/react-store'
import { useEffect, useMemo, useRef, useState } from 'react'

import SearchWorker from './file-search.worker?worker&inline'
import type { SearchReply, SearchSources, SearchTerms } from './file-search'
import { searchFolderQuery, searchSources } from './search-folders'
import type { FolderContents, SearchScope } from './search-folders'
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

/** Searches `sources` in a worker, which keeps the text between keystrokes. */
function useSearchWorker(
  sources: SearchSources | null,
  { query, matchCase, wholeWord }: SearchTerms,
) {
  const worker = useRef<Worker | null>(null)
  const [reply, setReply] = useState<
    (SearchReply & { sources: SearchSources }) | null
  >(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!sources) return
    // Send the text once per snapshot. Keystrokes send only the search terms.
    let search: Worker
    try {
      search = new SearchWorker()
    } catch {
      setFailed(true)
      return
    }
    worker.current = search
    search.onmessage = ({ data }: MessageEvent<SearchReply>) => {
      setFailed(false)
      setReply({ ...data, sources })
    }
    search.onerror = () => setFailed(true)
    search.postMessage(sources)
    return () => {
      search.terminate()
      worker.current = null
    }
  }, [sources])
  useEffect(() => {
    worker.current?.postMessage({ query, matchCase, wholeWord })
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
