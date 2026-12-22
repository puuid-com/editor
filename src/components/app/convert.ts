import { notify } from './notice-store'
import { notifyProblem } from '#/components/editor/actions'
import {
  activeLanguage,
  activeVars,
  editorStore,
  getView,
} from '#/components/editor/editor-store'
import { editorText } from '#/components/editor/text'
import { convertDocument } from '#/lib/convert/convert'
import { typedName, untypedName } from '#/lib/document'
import { createFile, filesCollection } from '#/lib/store/files'
import { moveFile } from '#/lib/store/folders'
import { setActive } from '#/lib/store/session'
import { m } from '#/paraglide/messages'
import type { ConvertTarget } from '#/lib/convert/convert'

/** Opens the active file written as `target` in a new tab, beside it in its folder. */
export function convertActive(target: ConvertTarget) {
  const view = getView()
  const file = filesCollection.get(editorStore.state.fileId ?? '')
  if (!view || !file) return
  const result = convertDocument(editorText(view), activeLanguage(), target, {
    name: untypedName(file.name),
    vars: activeVars(),
  })
  if (!result.ok) {
    if (result.error) notifyProblem(m.convert_failed(), result.error)
    else notify.info(m.convert_empty())
    return
  }
  const { id } = createFile(
    typedName(file.name, target),
    result.text,
    file.profileId,
  )
  if (file.folderId)
    void moveFile(id, file.folderId).catch(() =>
      notify.error(m.explorer_failed()),
    )
  setActive(id)
  if (!result.rows) return
  const { count, name } = result.rows
  notify.success(
    name ? m.convert_rows_from({ name, count }) : m.convert_rows({ count }),
  )
}
