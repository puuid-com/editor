import { isNull, useLiveQuery } from '@tanstack/react-db'
import { useDebouncedValue } from '@tanstack/react-pacer'
import { useQueries } from '@tanstack/react-query'
import type { UseQueryResult } from '@tanstack/react-query'
import { useSelector } from '@tanstack/react-store'
import { useEffect, useMemo, useState } from 'react'

import SearchWorker from './file-search.worker?worker&inline'
import { searchResponder } from './file-search'
import type { SearchGroup, SearchReply, SearchTerms } from './file-search'
import { fileFilter, searchEntries, searchFolderQuery } from './search-folders'
import type { FolderContents } from './search-folders'
import { createSearchSession } from './search-session'
import type { Searcher } from './search-session'
import type { SearchScope } from './search-store'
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

/** Starts a worker, or in the desktop app, whose handles only read files in the page, does without. */
function startSearcher(
  onReply: (reply: SearchReply) => void,
  onError: () => void,
): Searcher {
  if (desktop()) {
    const { receive, stop } = searchResponder(onReply)
    return { send: receive, stop }
  }
  const worker = new SearchWorker()
  worker.onmessage = ({ data }: MessageEvent<SearchReply>) => onReply(data)
  worker.onerror = onError
  return {
    send: (message) => worker.postMessage(message),
    stop: () => worker.terminate(),
  }
}

/**
 * Searches the files in `scope` whose name fits `only`, for as long as it's
 * mounted: edits, new files and folders opened later join the results.
 */
export function useFileSearch(
  scope: SearchScope,
  only: string,
  activeId: string | null,
  { query, matchCase, wholeWord, regexp }: SearchTerms,
) {
  // Erasing the text clears the results at once.
  const [typed] = useDebouncedValue(query, { wait: 250 })
  const searched = query && typed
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
  const enabled = !!searched && scope !== 'file'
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
        ...searchFolderQuery(root, scope === 'all'),
        enabled,
      })),
    combine: combineFolders,
  })
  const entries = useMemo(() => {
    const fits = fileFilter(only)
    return searchEntries({
      scope,
      activeId,
      rows,
      roots,
      contents: folders.contents,
    }).filter((entry) => fits(entry.name))
  }, [scope, activeId, rows, roots, folders.contents, only])

  const [session] = useState(() => createSearchSession(startSearcher))
  useEffect(() => {
    session.update(entries, { query: searched, matchCase, wholeWord, regexp })
  }, [session, entries, searched, matchCase, wholeWord, regexp])
  useEffect(() => session.stop, [session])

  const results = useSelector(session.results, (state) => state)
  const { groups: byId } = results
  const groups = useMemo(
    () =>
      entries.flatMap((entry): Array<SearchGroup> => {
        const group = byId.get(entry.id)
        return group ? [group] : []
      }),
    [entries, byId],
  )
  return {
    groups,
    failed: results.failed,
    limited: results.limited,
    pending:
      query !== searched || results.pending || (enabled && folders.pending),
    skipped:
      results.skipped ||
      (enabled && folders.skipped) ||
      (scope === 'all' && roots.some((root) => root.access !== 'granted')),
  }
}
