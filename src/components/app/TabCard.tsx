import { useSelector } from '@tanstack/react-store'
import { Suspense, lazy, useMemo, useRef, useState } from 'react'

import { setCard, uiStore } from './ui-store'
import { focusFileView, getFileView } from '#/components/editor/editor-store'
import { Popover, PopoverAnchor, PopoverContent } from '#/components/ui/popover'
import { lazyPart } from '#/lib/lazy'
import { m } from '#/paraglide/messages'
import type { TabFile } from './files'

const FileCard = lazyPart(() =>
  import('./on-demand').then((mod) => mod.FileCard),
)
const ZplExportDialog = lazy(() =>
  import('#/components/zpl/pane-actions').then((mod) => ({
    default: mod.ZplExportDialog,
  })),
)

/** What a tab's card needs to know of the pane it is in. */
export interface TabPane {
  id: string
  wide: boolean
  hasPanel: boolean
}

/** A ref to a file's editor, read when the focus goes back to it. */
const editorRef = (fileId: string) => ({
  get current() {
    return getFileView(fileId)?.contentDOM ?? null
  },
})

/**
 * A tab with the card of everything to do with its file, which opens under
 * its name. `children` is the tab itself.
 */
export function TabCard({
  file,
  files,
  pane,
  children,
}: {
  file: TabFile
  files: Array<TabFile>
  pane: TabPane
  children: React.ReactElement
}) {
  const open = useSelector(uiStore, (s) => s.cardId === file.id)
  const contentRef = useRef<HTMLDivElement>(null)
  // Closed by a press elsewhere, which already put the focus where it goes.
  const pressedAway = useRef(false)
  // Bumped per label download, so each dialog starts fresh.
  const [label, setLabel] = useState({
    id: 0,
    open: false,
    format: 'pdf' as 'pdf' | 'png',
  })
  const editor = useMemo(() => editorRef(file.id), [file.id])

  return (
    <Popover
      open={open}
      onOpenChange={(next) => setCard(next ? file.id : null)}
    >
      <PopoverAnchor asChild>{children}</PopoverAnchor>
      <PopoverContent
        ref={contentRef}
        align="start"
        sideOffset={6}
        collisionPadding={8}
        tabIndex={-1}
        aria-label={m.card_label({ name: file.name })}
        className="max-h-(--radix-popover-content-available-height) w-92 max-w-[calc(100vw-1rem)] gap-0 overflow-y-auto overscroll-contain rounded-xl p-0"
        onOpenAutoFocus={(e) => {
          // The name is the first field; focusing it would invite typing over it.
          e.preventDefault()
          pressedAway.current = false
          contentRef.current?.focus()
        }}
        onEscapeKeyDown={(e) => {
          // The first Escape drops an edited name, the next closes the card.
          const field = e.target
          if (field instanceof HTMLInputElement && field.value !== file.name)
            e.preventDefault()
        }}
        onInteractOutside={(e) => {
          // The tab's own press toggles the card, and the card's menus, which
          // open outside it, belong to it.
          const own = `[data-tab-id="${file.id}"], [role="menu"]`
          if ((e.target as Element | null)?.closest(own)) e.preventDefault()
          else pressedAway.current = true
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault()
          if (!pressedAway.current) focusFileView(file.id)
        }}
      >
        <FileCard
          fileId={file.id}
          paneId={pane.id}
          files={files}
          wide={pane.wide}
          hasPanel={pane.hasPanel}
          onExportLabel={(format) =>
            setLabel((current) => ({ id: current.id + 1, open: true, format }))
          }
        />
      </PopoverContent>
      {label.id > 0 && (
        <Suspense>
          <ZplExportDialog
            key={label.id}
            fileId={file.id}
            format={label.format}
            open={label.open}
            onOpenChange={(next) => setLabel((c) => ({ ...c, open: next }))}
            returnFocusRef={editor}
          />
        </Suspense>
      )}
    </Popover>
  )
}
