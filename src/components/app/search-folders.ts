import { queryOptions } from '@tanstack/react-query'

import { diskKeys, vaultQuery } from './disk-queries'
import type { SearchEntry } from './file-search'
import type { SearchScope } from './search-store'
import { listFiles } from '#/lib/disk-tree'
import { imageMime, isImageData } from '#/lib/image-file'
import { isExcluded } from '#/lib/obsidian'
import type { Vault } from '#/lib/obsidian'
import type { DiskRoot } from '#/lib/store/disk'
import { folderPath } from '#/lib/store/folders'
import type { FileLocation, XmlFile } from '#/lib/store/files'

export interface FolderContents {
  rootId: string
  vault: Vault | null
  files: Array<SearchEntry>
  skipped: boolean
}

const diskSearchId = ({ rootId, path }: FileLocation) => `${rootId}/${path}`

/** Discover handles once per folder. The search worker reads text only as needed. */
export const searchFolderQuery = (root: DiskRoot, unopened: boolean) =>
  queryOptions({
    queryKey: [...diskKeys.root(root.id), 'content-search', unopened],
    staleTime: 0,
    networkMode: 'always',
    queryFn: async ({ signal, client }): Promise<FolderContents> => {
      // An open tab already has its text. Only its vault exclusions matter.
      if (!unopened) {
        const vault = await client.fetchQuery(vaultQuery(root))
        return { rootId: root.id, vault, files: [], skipped: false }
      }
      let skipped = false
      const [entries, vault] = await Promise.all([
        listFiles(root.handle, {
          limit: Infinity,
          signal,
          onUnreadable: () => {
            skipped = true
          },
        }),
        client.fetchQuery(vaultQuery(root)),
      ])
      const files: Array<SearchEntry> = []
      for (const entry of entries) {
        if (imageMime(entry.name) || isExcluded(vault, entry.path)) continue
        const location = { rootId: root.id, path: entry.path }
        files.push({
          id: diskSearchId(location),
          name: `${root.name}/${entry.path}`,
          location,
          handle: entry.handle as FileSystemFileHandle,
        })
      }
      return { rootId: root.id, vault, files, skipped }
    },
  })

type SearchRow = Pick<
  XmlFile,
  'id' | 'name' | 'folderId' | 'content' | 'location' | 'closed'
>

/**
 * The files to search, in the order their results show: the browser's, then
 * each folder's as it lists them. A file open in a tab keeps its place there
 * and has its latest edits, so opening a result moves nothing.
 */
export function searchEntries({
  scope,
  activeId,
  rows,
  roots,
  contents,
}: {
  scope: SearchScope
  activeId: string | null
  rows: ReadonlyArray<SearchRow>
  roots: ReadonlyArray<DiskRoot>
  contents: ReadonlyArray<FolderContents>
}): Array<SearchEntry> {
  const files: Array<SearchEntry> = []
  const live = new Map<string, SearchEntry | null>()
  const folderByRoot = new Map(contents.map((item) => [item.rootId, item]))
  const rootById = new Map(roots.map((item) => [item.id, item]))
  for (const row of rows) {
    if (scope === 'file' ? row.id !== activeId : scope === 'tabs' && row.closed)
      continue
    const { location } = row
    const id = location ? diskSearchId(location) : row.id
    const image = imageMime(row.name) || isImageData(row.content)
    const name = location
      ? diskName(location, rootById, scope === 'file' ? null : folderByRoot)
      : row.folderId
        ? [folderPath(row.folderId), row.name].filter(Boolean).join('/')
        : row.name
    const entry =
      image || name === null
        ? null
        : { id, name, fileId: row.id, location, content: row.content }
    if (location && scope === 'all') live.set(id, entry)
    else if (entry) files.push(entry)
  }
  if (scope !== 'all') return files
  for (const folder of contents) {
    for (const file of folder.files) {
      const open = live.get(file.id)
      live.delete(file.id)
      if (open !== null) files.push(open ?? file)
    }
  }
  // Not in their folder's list: new since, or the folder isn't connected.
  for (const entry of live.values()) if (entry) files.push(entry)
  return files
}

/** A disk tab's name under its folder, or null while it shouldn't show. */
function diskName(
  { rootId, path }: FileLocation,
  rootById: ReadonlyMap<string, DiskRoot>,
  /** Null to go without the folder's exclusions. */
  folderByRoot: ReadonlyMap<string, FolderContents> | null,
) {
  const root = rootById.get(rootId)
  if (folderByRoot) {
    const folder = folderByRoot.get(rootId)
    // Wait for a connected vault's exclusions before showing its open files.
    if (
      (root?.access === 'granted' && !folder) ||
      isExcluded(folder?.vault ?? null, path)
    )
      return null
  }
  return root ? `${root.name}/${path}` : path
}

/** One part of a filter: a piece of a path, or with `*` or `?`, a whole name or folder. */
function pathTest(part: string) {
  if (!/[*?]/.test(part)) return (path: string) => path.includes(part)
  const source = part
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*|\*|\?/g, (wildcard) =>
      wildcard === '**' ? '.*' : wildcard === '*' ? '[^/]*' : '[^/]',
    )
  const pattern = new RegExp(`(?:^|/)${source}(?:/|$)`)
  return (path: string) => pattern.test(path)
}

/** Reads a filter such as `*.xml, orders/, !archive` into a test of paths. */
export function fileFilter(filter: string) {
  const parts = filter
    .toLowerCase()
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part && part !== '!')
  const without = parts
    .filter((part) => part.startsWith('!'))
    .map((part) => pathTest(part.slice(1)))
  const within = parts.filter((part) => !part.startsWith('!')).map(pathTest)
  return (name: string) => {
    const path = name.toLowerCase()
    return (
      (!within.length || within.some((fits) => fits(path))) &&
      !without.some((fits) => fits(path))
    )
  }
}
