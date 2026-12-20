import { renameDiskFile } from './disk-workspace'
import { filesCollection, renameFile } from '#/lib/store/files'
import type { QueryClient } from '@tanstack/react-query'

/**
 * Renames a file where it is kept, on disk too for a file of an open folder.
 * Resolves to whether it took the name; what failed is reported on its own.
 */
export async function renameAnywhere(
  id: string,
  name: string,
  queryClient: QueryClient,
) {
  if (filesCollection.get(id)?.location) {
    if (!(await renameDiskFile(id, name))) return false
    // The explorer lists the folder as read from disk.
    await queryClient.invalidateQueries({ queryKey: ['disk'] })
    return true
  }
  return (
    (await renameFile(id, name)?.isPersisted.promise.then(
      () => true,
      () => false,
    )) ?? false
  )
}
