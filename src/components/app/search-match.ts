import { openDiskFile } from './disk-workspace'
import type { FileMatch, SearchGroup } from './file-search'
import { notify } from './notice-store'
import { setSettingsActive } from './settings-tab'
import { endCompare } from './ui-store'
import { focusFileView } from '#/components/editor/editor-store'
import { selectFound } from '#/components/editor/find'
import { fileAtPath } from '#/lib/disk-tree'
import { diskRoot } from '#/lib/store/disk'
import { fileAt, filesCollection, isOpen, reopenFile } from '#/lib/store/files'
import { sessionStore, setActive } from '#/lib/store/session'
import { m } from '#/paraglide/messages'

/** The id of the file a match is in, opened in a tab if it wasn't. */
async function openGroup({ id, fileId, location }: SearchGroup) {
  const open =
    fileId ?? (location && fileAt(location.rootId, location.path)?.id)
  if (open || !location) {
    await reopenFile(open ?? id)
    return open ?? id
  }
  const root = diskRoot(location.rootId)
  if (root?.access !== 'granted') return null
  const handle = await fileAtPath(root.handle, location.path)
  return openDiskFile(root, {
    name: handle.name,
    path: location.path,
    kind: 'file',
    handle,
  })
}

/** Goes to a match, once its editor is there: it may have to open first. */
export async function openSearchMatch(group: SearchGroup, hit: FileMatch) {
  const fileId = await openGroup(group).catch(() => null)
  if (!fileId || !isOpen(filesCollection.get(fileId))) {
    notify.info(m.find_match_changed())
    return
  }
  setSettingsActive(false)
  endCompare()
  setActive(fileId)
  // A view hidden behind Settings or a comparison can already be registered.
  // Let the pane reveal it before trying to focus it.
  requestAnimationFrame(() => {
    if (sessionStore.state.activeId !== fileId) return
    focusFileView(fileId, (view) => {
      const { state } = view
      const to = hit.from + hit.length
      if (
        to > state.doc.length ||
        state.sliceDoc(hit.from, hit.from + hit.text.length) !== hit.text
      ) {
        notify.info(m.find_match_changed())
        return
      }
      selectFound(view, hit.from, to)
    })
  })
}
