import { useSelector } from '@tanstack/react-store'
import { Suspense, lazy, useMemo, useRef, useState } from 'react'

import { setCard, uiStore } from './ui-store'
import { focusFileView, getFileView } from '#/components/editor/editor-store'
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverTrigger,
} from '#/components/ui/popover'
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

/** What a file's menu needs to know of the pane it is in. */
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
 * The card of everything to do with a file, behind the ⋯ at the end of its
 * bar. Right-clicking its tab opens it too, at the pointer. `children` is the
 * button.
 */
export function FileMenu({
  file,
  files,
  pane,
  compact,
  children,
}: {
  file: Pick<TabFile, 'id' | 'name'>
  files: Array<TabFile>
  pane: TabPane
  /** The bar has no room for its own actions, so the card shows them. */
  compact: boolean
  children: React.ReactElement
}) {
  const open = useSelector(uiStore, (s) => s.cardId === file.id)
  const at = useSelector(uiStore, (s) => (open ? s.cardAt : null))
  const pointer = useMemo(
    () =>
      at && {
        current: {
          getBoundingClientRect: () => DOMRect.fromRect({ x: at.x, y: at.y }),
        },
      },
    [at],
  )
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
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      {pointer && <PopoverAnchor virtualRef={pointer} />}
      <PopoverContent
        ref={contentRef}
        align={at ? 'start' : 'end'}
        sideOffset={at ? 2 : 6}
        collisionPadding={8}
        tabIndex={-1}
        aria-label={m.card_label({ name: file.name })}
        className="max-h-(--radix-popover-content-available-height) w-92 max-w-[calc(100vw-1rem)] gap-0 overflow-y-auto overscroll-contain p-0"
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
          // The card's menus open outside it, and belong to it.
          if ((e.target as Element | null)?.closest('[role="menu"]'))
            e.preventDefault()
          else pressedAway.current = true
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault()
          // Another right-click has already opened a card, which taking the
          // focus would close.
          if (uiStore.state.cardId) return
          if (!pressedAway.current) focusFileView(file.id)
        }}
      >
        <FileCard
          fileId={file.id}
          paneId={pane.id}
          files={files}
          wide={pane.wide}
          hasPanel={pane.hasPanel}
          actions={compact}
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
