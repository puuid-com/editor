import {
  IconAlertTriangle,
  IconBarcode,
  IconBinaryTree2,
  IconChevronDown,
  IconCircleCheck,
  IconCode,
  IconCopy,
  IconDots,
  IconDownload,
  IconEye,
  IconFold,
  IconFoldDown,
  IconGitCompare,
  IconLayoutColumns,
  IconLayoutRows,
  IconShare2,
  IconTable,
  IconTransform,
  IconWand,
} from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'

import { convertActive } from './convert'
import { FILE_TYPES, canReadAs, setFileType, useFileType } from './file-type'
import { fileLook } from './file-look'
import { FileIcon } from './FileIcon'
import { FileMenu } from './FileMenu'
import { compareFiles } from './seam'
import { ShortcutKeys } from './ShortcutKeys'
import { setShareOpen } from './ui-store'
import {
  copyFile,
  downloadFile,
  formatActive,
} from '#/components/editor/actions'
import { foldFile } from '#/components/editor/fold-all'
import {
  editorStore,
  getFileView,
  revealRange,
} from '#/components/editor/editor-store'
import { Button } from '#/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '#/components/ui/tooltip'
import { useFileKind, useOpenFiles } from '#/hooks/use-files'
import { convertTargets } from '#/lib/convert/convert'
import { canFormat, downloadName, typedName } from '#/lib/document'
import { imageMime } from '#/lib/image-file'
import { shortcuts } from '#/lib/shortcuts'
import {
  panelView,
  sessionStore,
  setActive,
  setPanelView,
} from '#/lib/store/session'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { TabFile } from './files'
import type { TabPane } from './FileMenu'
import type { Shortcut } from '#/lib/shortcuts'
import type { PanelView } from '#/lib/store/session'
import type { DocLanguage } from '#/lib/document'
import type { PaneEdge } from '#/lib/store/pane-layout'

/** Below this width, the bar keeps its rarer actions in the file's menu. */
const COMPACT_WIDTH = 600

/**
 * The bar over a file: what it is, whether it reads, how it shows, and what
 * there is to do with it, each one click away. The rest is behind ⋯.
 */
export function FileBar({
  fileId,
  files,
  pane,
  width,
  edge,
  active,
}: {
  fileId: string
  /** The tabs of the pane, for the menu's closing actions. */
  files: Array<TabFile>
  pane: TabPane
  /** The pane's width, once measured. */
  width: number
  /** Where the side panel sits beside the code. */
  edge: PaneEdge
  /** The file has the focus, so its parse is the editor's. */
  active: boolean
}) {
  const kind = useFileKind(fileId)
  if (!kind) return null
  const compact = width > 0 && width < COMPACT_WIDTH
  // Acting on a file makes it the one the editor's actions work on.
  const act = (action: () => void) => {
    setActive(fileId)
    requestAnimationFrame(action)
  }
  const empty = !kind.hasContent
  return (
    <div
      role="toolbar"
      aria-label={m.file_bar({ name: kind.name })}
      className="@container flex h-10 shrink-0 items-center gap-1 border-b bg-background px-2 max-md:h-12"
    >
      <TypeChip fileId={fileId} name={kind.name} image={kind.image} />
      {active && !empty && <Validity language={kind.language} />}
      {pane.hasPanel && !empty && (
        <ViewSwitch language={kind.language} edge={edge} />
      )}
      <span className="min-w-2 flex-1" />
      <FoldButton
        fileId={fileId}
        language={kind.language}
        empty={empty}
        act={act}
      />
      {!kind.image && canFormat(kind.language) && (
        <BarButton
          label={m.action_format()}
          shortcut={shortcuts.format}
          disabled={empty}
          onClick={() => act(formatActive)}
        >
          <IconWand />
        </BarButton>
      )}
      {!kind.image && (
        <BarButton
          label={m.card_copy()}
          hint={m.file_copy()}
          disabled={empty}
          onClick={() => void copyFile(fileId)}
        >
          <IconCopy />
        </BarButton>
      )}
      {!compact && (
        <>
          {!empty && <ConvertMenu language={kind.language} onPick={act} />}
          {!kind.image && <CompareMenu fileId={fileId} name={kind.name} />}
          <BarButton
            label={m.card_share()}
            hint={m.share_copy_hint()}
            onClick={() => act(() => setShareOpen(true))}
          >
            <IconShare2 />
          </BarButton>
          <BarButton
            label={m.file_download()}
            hint={downloadName(kind.name, kind.language)}
            disabled={empty}
            onClick={() => downloadFile(fileId)}
          >
            <IconDownload />
          </BarButton>
        </>
      )}
      <FileMenu
        file={{ id: fileId, name: kind.name }}
        files={files}
        pane={pane}
        compact={compact}
      >
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={m.card_label({ name: kind.name })}
          className="shrink-0 text-muted-foreground max-md:size-10"
        >
          <IconDots />
        </Button>
      </FileMenu>
    </div>
  )
}

function FoldButton({
  fileId,
  language,
  empty,
  act,
}: {
  fileId: string
  language: DocLanguage
  empty: boolean
  act: (action: () => void) => void
}) {
  const folded = useSelector(sessionStore, (s) =>
    Boolean(s.collapsed[fileId]?.length),
  )
  if (empty || (language !== 'xml' && language !== 'json')) return null
  return (
    <BarButton
      label={folded ? m.find_unfold_all() : m.find_fold_all()}
      iconOnly
      onClick={() =>
        act(() => {
          const view = getFileView(fileId)
          if (view) foldFile(view, !folded)
        })
      }
    >
      {folded ? <IconFoldDown /> : <IconFold />}
    </BarButton>
  )
}

/** An action of the bar: its icon, and its name where there is room. */
function BarButton({
  label,
  iconOnly,
  hint,
  shortcut,
  disabled,
  onClick,
  children,
}: {
  label: string
  iconOnly?: boolean
  hint?: string
  shortcut?: Shortcut
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* Disabled buttons get no pointer events, so the span holds the tooltip. */}
        <span tabIndex={disabled ? 0 : undefined} className="flex shrink-0">
          <Button
            variant="ghost"
            size="sm"
            aria-label={label}
            disabled={disabled}
            className={barButtonClass}
            onClick={onClick}
          >
            {children}
            {!iconOnly && <span className={barLabelClass}>{label}</span>}
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent className="flex max-w-64 flex-col items-start gap-0.5">
        <span className="flex items-center gap-2">
          {label}
          {shortcut && <ShortcutKeys shortcut={shortcut} />}
        </span>
        {hint && <span className="text-background/70">{hint}</span>}
      </TooltipContent>
    </Tooltip>
  )
}

const barButtonClass =
  'h-7 gap-1.5 px-1.5 text-[12.5px] font-normal text-foreground/80 hover:text-foreground max-md:h-10 max-md:min-w-10 @4xl:px-2 [&_svg:not([class*=size-])]:size-4 [&_svg]:text-muted-foreground hover:[&_svg]:text-foreground'

/** Labels show once the bar is wide enough for all of them. */
const barLabelClass = 'hidden @4xl:inline'

/** The type's button at the start of the bar. */
export const typeChipClass =
  'h-7 shrink-0 gap-1.5 rounded-md px-2 text-[12.5px] font-medium max-md:h-10'

/** A dot in the type's colour, set as `--tone` around it. */
export function TypeDot() {
  return (
    <span
      aria-hidden
      className="size-2 shrink-0 rounded-full bg-(--tone,var(--muted-foreground))"
    />
  )
}

/**
 * The file's type, in its colour. Picking another reads the file as that
 * type, which gives it that extension.
 */
function TypeChip({
  fileId,
  name,
  image,
}: {
  fileId: string
  name: string
  image: boolean
}) {
  const type = useFileType(fileId)
  // An empty file without an extension takes its type from what is typed.
  const auto = !!type && !/\.[^./]+$/.test(name) && type.content.trim() === ''
  const tone = auto ? undefined : fileLook(name).tone
  const style = tone
    ? ({ '--tone': `var(--hl-${tone})` } as React.CSSProperties)
    : undefined
  const current = type
    ? FILE_TYPES.find((option) => option.value === type.language)
    : undefined
  if (image || !type)
    return (
      <span
        style={style}
        className={cn(typeChipClass, 'inline-flex items-center')}
      >
        <TypeDot />
        {m.file_type_image()}
      </span>
    )
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          aria-label={m.file_change_type()}
          style={style}
          className={typeChipClass}
        >
          <TypeDot />
          {auto ? m.draft_type_auto() : current?.label()}
          <IconChevronDown className="size-3 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        <DropdownMenuLabel className="text-muted-foreground">
          {m.file_read_as()}
        </DropdownMenuLabel>
        {FILE_TYPES.map((option) => (
          <DropdownMenuCheckboxItem
            key={option.value}
            checked={!auto && option.value === type.language}
            disabled={!canReadAs(type.content, option.value)}
            onCheckedChange={() => void setFileType(fileId, option.value)}
          >
            <FileIcon
              file={{ name: typedName('', option.value), empty: false }}
            />
            {option.label()}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Languages whose content parses, and so can fail to. */
const CHECKED: ReadonlySet<DocLanguage> = new Set([
  'xml',
  'json',
  'csv',
  'flat',
])

/**
 * Whether the focused file reads as its type: a check, or how many errors
 * there are, leading to the first.
 */
function Validity({ language }: { language: DocLanguage }) {
  const errors = useSelector(editorStore, (s) => s.doc.errors)
  if (!CHECKED.has(language)) return null
  const first = errors.at(0)
  if (!first)
    return (
      <span className="flex h-7 shrink-0 items-center gap-1 px-1.5 text-[12.5px] text-success max-md:hidden">
        <IconCircleCheck className="size-4" />
        <span className="hidden @2xl:inline">{m.file_valid()}</span>
      </span>
    )
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 shrink-0 gap-1 px-1.5 text-[12.5px] font-normal text-destructive hover:bg-destructive/10 hover:text-destructive max-md:h-10"
          onClick={() => revealRange(first.from, first.to)}
        >
          <IconAlertTriangle className="size-4" />
          {m.file_errors({ count: errors.length })}
        </Button>
      </TooltipTrigger>
      <TooltipContent className="max-w-80">{first.message}</TooltipContent>
    </Tooltip>
  )
}

/** The panel's name and icon for each kind of file. */
function panelOf(language: DocLanguage) {
  switch (language) {
    case 'csv':
      return { label: m.panel_table(), icon: IconTable }
    case 'flat':
      return { label: m.panel_records(), icon: IconTable }
    case 'md':
      return { label: m.view_preview(), icon: IconEye }
    case 'zpl':
      return { label: m.view_label_preview(), icon: IconBarcode }
    default:
      return { label: m.view_tree(), icon: IconBinaryTree2 }
  }
}

/** Code, code and panel, or the panel alone: the same three for every file. */
function ViewSwitch({
  language,
  edge,
}: {
  language: DocLanguage
  edge: PaneEdge
}) {
  const view = useSelector(sessionStore, panelView)
  const panel = panelOf(language)
  const Panel = panel.icon
  const Split =
    edge === 'top' || edge === 'bottom' ? IconLayoutRows : IconLayoutColumns
  const views: Array<{
    value: PanelView
    label: string
    icon: React.ReactNode
  }> = [
    { value: 'code', label: m.view_code(), icon: <IconCode /> },
    { value: 'split', label: m.view_split(), icon: <Split /> },
    { value: 'panel', label: panel.label, icon: <Panel /> },
  ]
  return (
    <ToggleGroup
      type="single"
      spacing={0}
      aria-label={m.view_label()}
      value={view}
      onValueChange={(value) => {
        if (value) setPanelView(value as PanelView)
      }}
      className="ml-1 shrink-0 rounded-lg bg-muted p-0.5"
    >
      {views.map((option) => (
        <Tooltip key={option.value}>
          <TooltipTrigger asChild>
            <ToggleGroupItem
              value={option.value}
              aria-label={option.label}
              // The tooltip takes over `data-state`, so the picked one is
              // styled by `aria-checked`.
              className="h-6 gap-1.5 rounded-md! border-0 px-2! text-[12px] font-normal text-muted-foreground hover:bg-transparent hover:text-foreground aria-checked:bg-background aria-checked:text-foreground aria-checked:shadow-[0_1px_2px_oklch(0_0_0/14%),0_0_0_0.5px_oklch(0_0_0/6%)] max-md:h-9 dark:aria-checked:bg-foreground/14 [&_svg:not([class*=size-])]:size-3.5"
            >
              {option.icon}
              <span className="hidden @2xl:inline">{option.label}</span>
            </ToggleGroupItem>
          </TooltipTrigger>
          <TooltipContent className="flex items-center gap-2 @2xl:hidden">
            {option.label}
            {option.value !== 'split' && (
              <ShortcutKeys shortcut={shortcuts.togglePanel} />
            )}
          </TooltipContent>
        </Tooltip>
      ))}
    </ToggleGroup>
  )
}

/** The other formats the file's data can be written in, each as a new file. */
function ConvertMenu({
  language,
  onPick,
}: {
  language: DocLanguage
  onPick: (action: () => void) => void
}) {
  const targets = convertTargets(language)
  if (!targets.length) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={m.convert()}
          className={barButtonClass}
        >
          <IconTransform />
          <span className={barLabelClass}>{m.bar_convert()}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel className="text-muted-foreground">
          {m.convert_new_file()}
        </DropdownMenuLabel>
        {targets.map((target) => (
          <DropdownMenuItem
            key={target}
            onSelect={() => onPick(() => convertActive(target))}
          >
            <FileIcon file={{ name: typedName('', target), empty: false }} />
            {FILE_TYPES.find((type) => type.value === target)?.label()}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Shows the file's changes against another open one, the other as the original. */
function CompareMenu({ fileId, name }: { fileId: string; name: string }) {
  const others = useOpenFiles().filter(
    (other) => other.id !== fileId && !imageMime(other.name),
  )
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={m.compare_with()}
          disabled={!others.length}
          className={barButtonClass}
        >
          <IconGitCompare />
          <span className={barLabelClass}>{m.bar_compare()}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-80 w-60">
        <DropdownMenuLabel className="text-muted-foreground">
          {m.compare_with_heading({ name })}
        </DropdownMenuLabel>
        {others.map((other) => (
          <DropdownMenuItem
            key={other.id}
            onSelect={() => compareFiles(other.id, fileId)}
          >
            <FileIcon file={other} />
            <span className="truncate">{other.name}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
