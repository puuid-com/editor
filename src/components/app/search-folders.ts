import { queryOptions } from '@tanstack/react-query'

import { diskKeys, vaultQuery } from './disk-queries'
import type { DiskSearchFile, SearchFile, SearchSources } from './file-search'
import { listFiles } from '#/lib/disk-tree'
import { imageMime, isImageData } from '#/lib/image-file'
import { isExcluded } from '#/lib/obsidian'
import type { Vault } from '#/lib/obsidian'
import type { DiskRoot } from '#/lib/store/disk'
import { folderPath } from '#/lib/store/folders'
import type { FileLocation, XmlFile } from '#/lib/store/files'

export type SearchScope = 'all' | 'tabs'

export interface FolderContents {
  rootId: string
  vault: Vault | null
  files: Array<DiskSearchFile>
  skipped: boolean
}

const diskSearchId = ({ rootId, path }: FileLocation) => `${rootId}/${path}`

/** Discover handles once per folder. The search worker reads text only as needed. */
export const searchFolderQuery = (root: DiskRoot, scope: SearchScope) =>
  queryOptions({
    queryKey: [...diskKeys.root(root.id), 'content-search', scope],
    staleTime: 0,
    networkMode: 'always',
    queryFn: async ({ signal, client }): Promise<FolderContents> => {
      // An open tab already has its text. Only its vault exclusions matter.
      if (scope === 'tabs') {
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
      const files: Array<DiskSearchFile> = []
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

/** The files to search: browser files by folder path, open disk tabs with their edits, and the rest of each folder. */
export function searchSources(
  scope: SearchScope,
  rows: ReadonlyArray<SearchRow>,
  roots: ReadonlyArray<DiskRoot>,
  contents: ReadonlyArray<FolderContents>,
): SearchSources {
  const live = new Set<string>()
  const files: Array<SearchFile> = []
  const folderByRoot = new Map(contents.map((item) => [item.rootId, item]))
  const rootById = new Map(roots.map((item) => [item.id, item]))
  for (const row of rows) {
    if (scope === 'tabs' && row.closed) continue
    if (row.location) live.add(diskSearchId(row.location))
    if (imageMime(row.name) || isImageData(row.content)) continue
    const name = row.location
      ? diskName(row.location, rootById, folderByRoot)
      : row.folderId
        ? [folderPath(row.folderId), row.name].filter(Boolean).join('/')
        : row.name
    if (name !== null) files.push({ id: row.id, name, content: row.content })
  }
  const disk =
    scope === 'tabs'
      ? []
      : contents.flatMap((folder) =>
          folder.files.filter((file) => !live.has(file.id)),
        )
  return { files, disk }
}

/** A disk tab's name under its folder, or null while it shouldn't show. */
function diskName(
  { rootId, path }: FileLocation,
  rootById: ReadonlyMap<string, DiskRoot>,
  folderByRoot: ReadonlyMap<string, FolderContents>,
) {
  const folder = folderByRoot.get(rootId)
  const root = rootById.get(rootId)
  // Wait for a connected vault's exclusions before showing its open files.
  if (
    (root?.access === 'granted' && !folder) ||
    isExcluded(folder?.vault ?? null, path)
  )
    return null
  return root ? `${root.name}/${path}` : path
}
