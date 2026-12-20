import { IconArrowsMinimize, IconLayoutColumns } from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'

import { MAX_PANES, openBeside, setZoomed } from './panes'
import { endPaneDrag, startPaneDrag } from './pane-drag'
import { ToolbarButton } from './ToolbarButton'
import { newFile, newZplFile } from './files'
import { CommandMenuButton } from './CommandMenuButton'
import { FileIcon } from './FileIcon'
import { TabStrip } from './TabStrip'
import { Button } from '#/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { SidebarTrigger } from '#/components/ui/sidebar'
import { sessionStore, setActive } from '#/lib/store/session'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { TabFile } from './files'
import type { HeaderSeams } from './seam'
import type { FilePaneGroup, PaneEdge } from '#/lib/store/pane-layout'

/** One empty list, so the selector's result doesn't change on every read. */
const NO_PANES: Array<FilePaneGroup> = []

/**
 * The top of a sheet: its tabs, whose names open each file's card. It stops
 * short of an end that has a clasp, which sits on the frame in its place.
 * Drag the free space to move the whole sheet.
 */
export function AppHeader({
  paneId,
  files,
  allFiles,
  fileId,
  active,
  count,
  first,
  opens,
  seams,
  narrow,
  zoomed = false,
  wide,
  hasPanel,
  settings = false,
  settingsActive = false,
  children,
}: {
  paneId: string
  files: Array<TabFile>
  allFiles: Array<TabFile>
  fileId: string
  active: boolean
  count: number
  /** The first pane on screen, in reading order. */
  first: boolean
  /** The pane at the end of the top row, which opens files beside it. */
  opens: boolean
  /** The ends of the header that leave their place to a clasp. */
  seams: HeaderSeams
  /** There is room for the tabs only. */
  narrow: boolean
  /** This pane shows alone, maximized over the others. */
  zoomed?: boolean
  wide: boolean
  /** Whether the file type has a side panel to toggle and move. */
  hasPanel: boolean
  /** The settings tab sits in this pane. */
  settings?: boolean
  /** The settings tab is picked, in place of `fileId`. */
  settingsActive?: boolean
  /** The clasp to the sheet above, at the end of the row. */
  children?: React.ReactNode
}) {
  const movable = wide && count > 1 && !zoomed

  const { left, right, compact } = seams
  const room = cn('shrink-0 max-md:hidden', compact ? 'w-7' : 'w-18.5')

  return (
    <div className="flex h-12 shrink-0 md:h-10">
      {left ? <span className={room} /> : null}
      <header
        draggable={movable}
        onDragStart={(e) => {
          // A tab dragged out of the row isn't the sheet.
          if (e.target !== e.currentTarget) return
          startPaneDrag(e, { kind: 'pane', id: paneId })
        }}
        onDragEnd={endPaneDrag}
        className={cn(
          'relative z-10 flex min-w-0 flex-1 items-center gap-0.5 bg-background px-1.5 md:rounded-t-xl md:border md:border-b-0',
          left && 'md:before:sheet-fillet-left',
          (right || children) && 'md:after:sheet-fillet-right',
        )}
      >
        {/* Phones open the sidebar as a drawer from here. */}
        {first ? (
          <SidebarTrigger className="shrink-0 text-muted-foreground max-md:size-11 md:hidden" />
        ) : null}
        <TabStrip
          files={files}
          activeId={fileId}
          narrow={narrow}
          pane={{ id: paneId, wide, hasPanel }}
          focused={active}
          settings={settings}
          settingsActive={settingsActive}
        />
        {first ? <CommandMenuButton /> : null}
        {wide ? (
          <Arrange
            count={count}
            zoomed={zoomed}
            opens={opens}
            fileId={fileId}
            allFiles={allFiles}
          />
        ) : null}
      </header>
      {children ? (
        <div className="flex items-center pl-2">{children}</div>
      ) : null}
      {right ? <span className={room} /> : null}
    </div>
  )
}

/** What changes the sheets on screen: back to all of them, or one more. */
function Arrange({
  count,
  zoomed,
  opens,
  fileId,
  allFiles,
}: {
  count: number
  zoomed: boolean
  opens: boolean
  fileId: string
  allFiles: Array<TabFile>
}) {
  if (zoomed)
    return (
      <ToolbarButton
        label={m.pane_restore()}
        hint={m.pane_restore_hint({ count })}
        size="sm"
        onClick={() => setZoomed(false)}
      >
        <IconArrowsMinimize />
        {m.pane_restore()}
      </ToolbarButton>
    )
  if (!opens || count >= MAX_PANES) return null
  return (
    <OpenBeside
      allFiles={allFiles}
      count={count}
      onOpen={() => setActive(fileId)}
    />
  )
}

/** Opens a file not on screen, or a new one, in a sheet beside this one. */
function OpenBeside({
  allFiles,
  count,
  onOpen,
}: {
  allFiles: Array<TabFile>
  count: number
  onOpen: () => void
}) {
  const panes = useSelector(sessionStore, (s) => s.panes ?? NO_PANES)
  const visible = new Set(panes.map((p) => p.activeId))
  const others = allFiles.filter((file) => !visible.has(file.id))
  const alone = count === 1
  const label = (
    <>
      <IconLayoutColumns />
      {alone && m.pane_side_by_side()}
    </>
  )
  const items = (edge: PaneEdge) => (
    <>
      {others.map((file) => (
        <DropdownMenuItem
          key={file.id}
          onSelect={() => openBeside(file.id, edge)}
        >
          <FileIcon file={file} />
          <span className="truncate">{file.name}</span>
        </DropdownMenuItem>
      ))}
      {others.length > 0 && <DropdownMenuSeparator />}
      <DropdownMenuItem
        onSelect={() => {
          onOpen()
          openBeside(newFile(), edge)
        }}
      >
        {m.file_new()}
      </DropdownMenuItem>
      <DropdownMenuItem
        onSelect={() => {
          onOpen()
          openBeside(newZplFile(), edge)
        }}
      >
        {m.file_new_zpl()}
      </DropdownMenuItem>
    </>
  )
  if (alone && others.length === 1)
    return (
      <Button
        variant="ghost"
        size="sm"
        onClick={() => openBeside(others[0].id)}
      >
        {label}
      </Button>
    )
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size={alone ? 'sm' : 'icon-sm'}
          className="shrink-0"
          aria-label={m.pane_side_by_side()}
          onClick={onOpen}
        >
          {label}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {items('right')}
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>{m.pane_open_below()}</DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-56">
            {items('bottom')}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
