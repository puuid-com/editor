import { useSelector } from '@tanstack/react-store'

import { PanelFrame } from './PanelFrame'
import { editorStore } from '#/components/editor/editor-store'
import { XmlTree } from '#/components/inspector/XmlTree'
import { PinnedFields } from '#/components/pins/PinnedFields'
import { lazyPart } from '#/lib/lazy'
import { m } from '#/paraglide/messages'
import type { PaneEdge } from '#/lib/store/pane-layout'

// Fixed-width files are rare, and their table is a library of its own.
const FlatRecords = lazyPart(() =>
  import('#/components/flat/FlatRecords').then((mod) => mod.FlatRecords),
)

const CsvTable = lazyPart(() =>
  import('#/components/csv/CsvTable').then((mod) => mod.CsvTable),
)

/** Pinned fields and the structure tree of the active document, or the
 * records of a flat file or rows of a CSV (which have no pins). */
export function SidePanel({ edge }: { edge: PaneEdge }) {
  const fileId = useSelector(editorStore, (s) => s.fileId)
  const language = useSelector(editorStore, (s) => s.doc.language)
  if (language === 'flat')
    return (
      <PanelFrame title={m.panel_records()} edge={edge}>
        <FlatRecords key={fileId} />
      </PanelFrame>
    )
  if (language === 'csv')
    return (
      <PanelFrame title={m.panel_table()} edge={edge}>
        <CsvTable key={fileId} />
      </PanelFrame>
    )
  return (
    <PanelFrame title={m.panel_structure()} edge={edge}>
      <div className="flex h-full min-h-0 flex-col overflow-hidden">
        <PinnedFields />
        <div className="min-h-0 flex-1">
          <XmlTree key={fileId} />
        </div>
      </div>
    </PanelFrame>
  )
}
