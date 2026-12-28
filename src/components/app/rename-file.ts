import { renameDiskFile } from './disk-workspace'
import { desktop } from '#/lib/desktop'
import { filesCollection, renameFile } from '#/lib/store/files'
import type { QueryClient } from '@tanstack/react-query'

export function selectBaseName(input: HTMLInputElement) {
  const dot = input.value.lastIndexOf('.')
  input.setSelectionRange(0, dot > 0 ? dot : input.value.length)
}

/** Radix normally selects the entire field after focus, including the extension. */
export function focusFileName(event: Event) {
  if (!desktop() || !(event.target instanceof HTMLElement)) return
  const input = event.target.querySelector('input')
  if (!input) return
  event.preventDefault()
  input.focus()
  selectBaseName(input)
}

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
