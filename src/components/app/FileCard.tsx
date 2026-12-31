import {
  IconBinary,
  IconBolt,
  IconChevronDown,
  IconCopy,
  IconCopyPlus,
  IconDeviceFloppy,
  IconDownload,
  IconFileExport,
  IconFileTypePdf,
  IconFolderSymlink,
  IconGitCompare,
  IconLayoutBoardSplit,
  IconPhoto,
  IconRefresh,
  IconShare2,
  IconTag,
  IconTrash,
  IconWand,
} from '@tabler/icons-react'
import { useLiveQuery } from '@tanstack/react-db'
import { useForm } from '@tanstack/react-form'
import { useQueryClient } from '@tanstack/react-query'
import { useSelector } from '@tanstack/react-store'
import { Suspense, lazy } from 'react'

import { convertActive } from './convert'
import { reloadFromDisk } from './disk-workspace'
import { FILE_TYPES, canReadAs, setFileType, useFileType } from './file-type'
import { duplicateFile } from './files'
import { FileIcon } from './FileIcon'
import { FileSettings } from './FileSettings'
import { notify } from './notice-store'
import { MAX_PANES, moveTab, openBeside, setZoomed, swapPane } from './panes'
import { renameAnywhere } from './rename-file'
import { compareFiles } from './seam'
import { ShortcutKeys } from './ShortcutKeys'
import {
  askDelete,
  closeTab,
  setCard,
  setPalette,
  setShareOpen,
} from './ui-store'
import {
  copyFile,
  copyFileBase64,
  downloadFile,
  formatActive,
} from '#/components/editor/actions'
import { saveAs } from '#/components/editor/disk'
import { editorStore } from '#/components/editor/editor-store'
import { exportMarkdownPdf } from '#/components/markdown/pdf/export-store'
import { Button } from '#/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '#/components/ui/input-group'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '#/components/ui/tooltip'
import { useCanWriteDisk } from '#/hooks/use-can-write-disk'
import { useDesktop } from '#/hooks/use-desktop'
import { useFileKind, useOpenFiles } from '#/hooks/use-files'
import { convertTargets } from '#/lib/convert/convert'
import { canFormat, downloadName, typedName } from '#/lib/document'
import { imageMime } from '#/lib/image-file'
import { shortcuts } from '#/lib/shortcuts'
import { filesCollection } from '#/lib/store/files'
import { folderPath, foldersCollection, moveFile } from '#/lib/store/folders'
import { paneNeighbor } from '#/lib/store/pane-layout'
import { sessionStore } from '#/lib/store/session'
import { m } from '#/paraglide/messages'
import type { TabFile } from './files'
import type { DocLanguage } from '#/lib/document'
import type { Shortcut } from '#/lib/shortcuts'
import type { FilePaneGroup, PaneEdge } from '#/lib/store/pane-layout'

const ZplMenuItems = lazy(() =>
  import('#/components/zpl/pane-actions').then((mod) => ({
    default: mod.ZplMenuItems,
  })),
)

/** One empty list, so the selector's result doesn't change on every read. */
const NO_PANES: Array<FilePaneGroup> = []

/** The ways a pane can trade places with the one beside it. */
const MOVES: ReadonlyArray<{ edge: PaneEdge; label: () => string }> = [
  { edge: 'left', label: m.pane_move_left },
  { edge: 'right', label: m.pane_move_right },
  { edge: 'top', label: m.pane_move_up },
  { edge: 'bottom', label: m.pane_move_down },
]

type Run = (action: () => void) => void

/**
 * Everything there is to do with one open file, behind the ⋯ of its bar:
 * what it is called and read as, how it is set up, where it sits and goes.
 * Where the bar has no room, its actions too. It acts on the active file.
 */
export function FileCard({
  fileId,
  paneId,
  files,
  wide,
  hasPanel,
  actions,
  onExportLabel,
}: {
  fileId: string
  paneId: string
  /** The tabs beside this one, itself included. */
  files: Array<TabFile>
  wide: boolean
  /** The file's type has a side panel. */
  hasPanel: boolean
  /** The file's bar has no room for its actions: the card shows them. */
  actions: boolean
  /** Asks for a label's file name, then downloads it. */
  onExportLabel: (format: 'pdf' | 'png') => void
}) {
  const kind = useFileKind(fileId)
  if (!kind) return null
  // The card goes first, so a dialog or the editor can take the focus.
  const run: Run = (action) => {
    setCard(null)
    requestAnimationFrame(action)
  }
  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5 p-2.5">
        <NameField key={kind.name} id={fileId} name={kind.name} />
        {actions && <MainActions fileId={fileId} kind={kind} run={run} />}
        {!kind.image && kind.hasContent && (
          <FileSettings hasPanel={hasPanel} movablePanel={wide} onRun={run} />
        )}
      </div>
      <div className="grid grid-cols-2 gap-x-1 border-t p-1.5">
        {actions && !kind.image && <CompareWith fileId={fileId} />}
        {actions && kind.hasContent && <ConvertTo kind={kind} run={run} />}
        {actions && !kind.image && (
          <Action
            icon={<IconBolt />}
            onClick={() => run(() => setPalette('actions'))}
          >
            {m.palette_actions_title()}
          </Action>
        )}
        {wide && <Place fileId={fileId} paneId={paneId} run={run} />}
        <Storage fileId={fileId} run={run} />
        {!kind.image && kind.hasContent && (
          <Exports
            fileId={fileId}
            language={kind.language}
            run={run}
            onExportLabel={onExportLabel}
          />
        )}
        {kind.language === 'zpl' && (
          <MenuAction icon={<IconTag />} label={m.card_label_options()}>
            <Suspense>
              <ZplMenuItems fileId={fileId} />
            </Suspense>
          </MenuAction>
        )}
      </div>
      <Ending fileId={fileId} files={files} run={run} />
    </>
  )
}

/** The file's name, saved with ↵ or on leaving the field, and its type. */
function NameField({ id, name }: { id: string; name: string }) {
  const queryClient = useQueryClient()
  const form = useForm({
    defaultValues: { name },
    onSubmit: async ({ value, formApi }) => {
      if (value.name.trim() === name) return formApi.reset()
      if (!(await renameAnywhere(id, value.name, queryClient))) formApi.reset()
    },
  })
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void form.handleSubmit()
      }}
    >
      <form.Field name="name">
        {(field) => (
          <InputGroup className="touch">
            <InputGroupAddon>
              <FileIcon file={{ name: field.state.value, empty: false }} />
            </InputGroupAddon>
            <InputGroupInput
              value={field.state.value}
              aria-label={m.rename_label()}
              className="font-medium"
              onFocus={(e) => {
                const dot = e.target.value.lastIndexOf('.')
                e.target.setSelectionRange(
                  0,
                  dot > 0 ? dot : e.target.value.length,
                )
              }}
              onChange={(e) => field.handleChange(e.target.value)}
              onBlur={() =>
                field.state.value.trim()
                  ? void form.handleSubmit()
                  : form.reset()
              }
              onKeyDown={(e) => {
                if (e.key !== 'Escape' || field.state.value === name) return
                e.stopPropagation()
                form.reset()
              }}
            />
            <TypeMenu id={id} />
          </InputGroup>
        )}
      </form.Field>
    </form>
  )
}

/** What the file is read as, and the other types it can be. */
function TypeMenu({ id }: { id: string }) {
  const type = useFileType(id)
  if (!type) return null
  const current = FILE_TYPES.find((option) => option.value === type.language)
  return (
    <InputGroupAddon align="inline-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <InputGroupButton
            aria-label={m.file_change_type()}
            className="text-muted-foreground"
          >
            {current?.label()}
            <IconChevronDown />
          </InputGroupButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          {FILE_TYPES.map((option) => (
            <DropdownMenuCheckboxItem
              key={option.value}
              checked={option.value === type.language}
              disabled={!canReadAs(type.content, option.value)}
              onCheckedChange={() => void setFileType(id, option.value)}
            >
              {option.label()}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </InputGroupAddon>
  )
}

type Kind = NonNullable<ReturnType<typeof useFileKind>>

/** The four things done most, as big as they are common. */
function MainActions({
  fileId,
  kind,
  run,
}: {
  fileId: string
  kind: Kind
  run: Run
}) {
  const formatError = useSelector(editorStore, (s) => s.doc.errors.at(0))
  const empty = !kind.hasContent
  const formats = !kind.image && canFormat(kind.language)
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-1.5">
      {formats && (
        <Tile
          icon={<IconWand />}
          label={m.action_format()}
          hint={formatError?.message}
          shortcut={shortcuts.format}
          disabled={empty || !!formatError}
          onClick={() => run(formatActive)}
        />
      )}
      {!kind.image && (
        <Tile
          icon={<IconCopy />}
          label={m.card_copy()}
          hint={m.file_copy()}
          disabled={empty}
          onClick={() => run(() => void copyFile(fileId))}
        />
      )}
      <Tile
        icon={<IconShare2 />}
        label={m.card_share()}
        hint={m.share_copy_hint()}
        onClick={() => run(() => setShareOpen(true))}
      />
      <Tile
        icon={<IconDownload />}
        label={m.file_download()}
        hint={downloadName(kind.name, kind.language)}
        disabled={empty}
        onClick={() => run(() => downloadFile(fileId))}
      />
    </div>
  )
}

function Tile({
  icon,
  label,
  hint,
  shortcut,
  disabled,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  /** More on what it does, or why it can't. */
  hint?: string
  shortcut?: Shortcut
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <Tooltip>
      {/* Disabled buttons get no pointer events, so the span holds the tooltip. */}
      <TooltipTrigger asChild>
        <span tabIndex={disabled ? 0 : undefined} className="grid">
          <Button
            variant="secondary"
            className="h-14 min-w-0 flex-col gap-1.5 px-1 font-normal"
            disabled={disabled}
            onClick={onClick}
          >
            {icon}
            <span className="max-w-full truncate">{label}</span>
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent
        side="bottom"
        className="flex max-w-64 items-center gap-2"
      >
        {hint ?? label}
        {shortcut && <ShortcutKeys shortcut={shortcut} />}
      </TooltipContent>
    </Tooltip>
  )
}

/** One of the card's smaller actions: an icon and what it does. */
function Action({
  icon,
  children,
  ...props
}: React.ComponentProps<typeof Button> & { icon: React.ReactNode }) {
  return (
    <Button
      variant="ghost"
      className="min-w-0 justify-start gap-2 px-2 font-normal touch [&>svg:first-child]:text-muted-foreground"
      {...props}
    >
      {icon}
      <span className="truncate">{children}</span>
    </Button>
  )
}

/** An action that asks for one more choice, from a menu. */
function MenuAction({
  icon,
  label,
  disabled,
  children,
}: {
  icon: React.ReactNode
  label: string
  disabled?: boolean
  children: React.ReactNode
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          disabled={disabled}
          className="min-w-0 justify-start gap-2 px-2 font-normal touch [&>svg:first-child]:text-muted-foreground"
        >
          {icon}
          <span className="truncate">{label}</span>
          <IconChevronDown className="ml-auto size-3 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 w-60">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Shows the file's changes against another open one, the other as the original. */
function CompareWith({ fileId }: { fileId: string }) {
  const others = useOpenFiles().filter(
    (other) => other.id !== fileId && !imageMime(other.name),
  )
  return (
    <MenuAction
      icon={<IconGitCompare />}
      label={m.compare_with()}
      disabled={!others.length}
    >
      {others.map((other) => (
        <DropdownMenuItem
          key={other.id}
          onSelect={() => {
            setCard(null)
            compareFiles(other.id, fileId)
          }}
        >
          <FileIcon file={other} />
          <span className="truncate">{other.name}</span>
        </DropdownMenuItem>
      ))}
    </MenuAction>
  )
}

/** The other formats the file's data can be written in, each as a new file. */
function ConvertTo({ kind, run }: { kind: Kind; run: Run }) {
  const targets = convertTargets(kind.language)
  if (!targets.length) return null
  return (
    <MenuAction icon={<IconFileExport />} label={m.convert()}>
      {targets.map((target) => (
        <DropdownMenuItem
          key={target}
          onSelect={() => run(() => convertActive(target))}
        >
          <FileIcon file={{ name: typedName('', target), empty: false }} />
          {FILE_TYPES.find((type) => type.value === target)?.label()}
        </DropdownMenuItem>
      ))}
    </MenuAction>
  )
}

/** Where the file shows: beside or below the others, with one, or alone. */
function Place({
  fileId,
  paneId,
  run,
}: {
  fileId: string
  paneId: string
  run: Run
}) {
  const panes = useSelector(sessionStore, (s) => s.panes ?? NO_PANES)
  const layout = useSelector(sessionStore, (s) => s.layout)
  const zoomed = useSelector(sessionStore, (s) => !!s.zoomed)
  const tabs = panes.find((p) => p.id === paneId)?.fileIds.length ?? 0
  // A pane's only tab has nothing to split from.
  const canSplit = panes.length < MAX_PANES && tabs > 1
  const split = panes.length > 1
  const moves = zoomed
    ? []
    : MOVES.filter((move) => paneNeighbor(layout, paneId, move.edge))
  return (
    <MenuAction
      icon={<IconLayoutBoardSplit />}
      label={m.card_place()}
      disabled={!canSplit && !split}
    >
      {canSplit && (
        <>
          <DropdownMenuItem onSelect={() => run(() => openBeside(fileId))}>
            {m.pane_open()}
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => run(() => openBeside(fileId, 'bottom'))}
          >
            {m.pane_open_below()}
          </DropdownMenuItem>
        </>
      )}
      {panes.map((pane) =>
        pane.id === paneId ? null : (
          <DropdownMenuItem
            key={pane.id}
            onSelect={() => run(() => moveTab(fileId, pane.id))}
          >
            <span className="truncate">
              {m.pane_move_with({
                name: filesCollection.get(pane.activeId)?.name ?? '',
              })}
            </span>
          </DropdownMenuItem>
        ),
      )}
      {moves.length > 0 && <DropdownMenuSeparator />}
      {moves.map((move) => (
        <DropdownMenuItem
          key={move.edge}
          onSelect={() => run(() => swapPane(paneId, move.edge))}
        >
          {move.label()}
        </DropdownMenuItem>
      ))}
      {split && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuCheckboxItem
            checked={zoomed}
            onCheckedChange={(alone) => run(() => setZoomed(alone))}
          >
            {m.pane_maximize()}
          </DropdownMenuCheckboxItem>
        </>
      )}
    </MenuAction>
  )
}

/** Where the file is kept: a copy, a folder, or a place on disk. */
function Storage({ fileId, run }: { fileId: string; run: Run }) {
  const writesDisk = useCanWriteDisk()
  const onDisk = !!filesCollection.get(fileId)?.location
  return (
    <>
      {writesDisk && (
        <Action
          icon={<IconDeviceFloppy />}
          onClick={() => run(() => void saveAs(fileId))}
        >
          {m.file_save_disk()}
        </Action>
      )}
      {onDisk ? (
        <Action
          icon={<IconRefresh />}
          onClick={() => run(() => void reloadFromDisk(fileId))}
        >
          {m.folder_reload()}
        </Action>
      ) : (
        <>
          <Action
            icon={<IconCopyPlus />}
            onClick={() =>
              run(() => {
                const { folderId = null } = filesCollection.get(fileId) ?? {}
                void duplicateFile(fileId, folderId).catch(failed)
              })
            }
          >
            {m.explorer_duplicate()}
          </Action>
          <MoveTo fileId={fileId} />
        </>
      )}
    </>
  )
}

const failed = () => notify.error(m.explorer_failed())

/** The browser's top level and its folders, to move the file to. */
function MoveTo({ fileId }: { fileId: string }) {
  const app = useDesktop()
  const { data: folders } = useLiveQuery({
    queryKey: ['folders'],
    query: (q) =>
      q
        .from({ folder: foldersCollection })
        .orderBy(({ folder }) => folder.name, 'asc'),
  })
  if (!folders.length) return null
  const current = filesCollection.get(fileId)?.folderId ?? null
  const move = (folderId: string | null) =>
    void moveFile(fileId, folderId).catch(failed)
  return (
    <MenuAction icon={<IconFolderSymlink />} label={m.card_move()}>
      <DropdownMenuItem disabled={!current} onSelect={() => move(null)}>
        {app ? m.explorer_other() : m.explorer_browser()}
      </DropdownMenuItem>
      {folders.map((folder) => (
        <DropdownMenuItem
          key={folder.id}
          disabled={folder.id === current}
          onSelect={() => move(folder.id)}
        >
          {folderPath(folder.id)}
        </DropdownMenuItem>
      ))}
    </MenuAction>
  )
}

/** The file in other forms: as base64, and a note or a label to print. */
function Exports({
  fileId,
  language,
  run,
  onExportLabel,
}: {
  fileId: string
  language: DocLanguage
  run: Run
  onExportLabel: (format: 'pdf' | 'png') => void
}) {
  return (
    <>
      {language === 'md' && (
        <Action
          icon={<IconFileTypePdf />}
          onClick={() =>
            run(() => exportMarkdownPdf({ kind: 'file', id: fileId }))
          }
        >
          {m.download_pdf()}
        </Action>
      )}
      {language === 'zpl' && (
        <>
          <Action
            icon={<IconFileTypePdf />}
            onClick={() => run(() => onExportLabel('pdf'))}
          >
            {m.download_pdf()}
          </Action>
          <Action
            icon={<IconPhoto />}
            onClick={() => run(() => onExportLabel('png'))}
          >
            {m.download_png()}
          </Action>
        </>
      )}
      <Action
        icon={<IconBinary />}
        onClick={() => run(() => void copyFileBase64(fileId))}
      >
        {m.file_copy_base64()}
      </Action>
    </>
  )
}

/** Closing the file, with others or not, and deleting it. */
function Ending({
  fileId,
  files,
  run,
}: {
  fileId: string
  files: Array<TabFile>
  run: Run
}) {
  const others = files.filter((f) => f.id !== fileId).map((f) => f.id)
  const index = files.findIndex((f) => f.id === fileId)
  const right = files.slice(index + 1).map((f) => f.id)
  return (
    <div className="flex items-center border-t p-1.5">
      <Button
        variant="ghost"
        className="px-2 font-normal touch"
        onClick={() => run(() => closeTab(fileId))}
      >
        {m.card_close()}
      </Button>
      {others.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="w-6 text-muted-foreground touch"
              aria-label={m.card_close_more()}
            >
              <IconChevronDown className="size-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-52">
            <DropdownMenuItem onSelect={() => run(() => closeTab(others))}>
              {m.tabs_close_others()}
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={!right.length}
              onSelect={() => run(() => closeTab(right))}
            >
              {m.tabs_close_right()}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => run(() => closeTab(files.map((f) => f.id)))}
            >
              {m.tabs_close_all()}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {!filesCollection.get(fileId)?.location && (
        <Button
          variant="ghost"
          className="ml-auto gap-2 px-2 font-normal text-destructive hover:bg-destructive/10 hover:text-destructive touch"
          onClick={() => run(() => askDelete(fileId))}
        >
          <IconTrash />
          {m.explorer_delete_file()}
        </Button>
      )}
    </div>
  )
}
