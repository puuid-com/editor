import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconBackspace,
  IconClipboard,
  IconCursorText,
  IconFile,
  IconFlag,
  IconFolder,
  IconHighlight,
  IconMoon,
  IconPencil,
  IconPin,
  IconReplace,
  IconSettings,
  IconUserCircle,
  IconVariable,
} from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual'
import { useEffect, useRef, useState } from 'react'

import { showFile } from './files'
import { stepLabel } from './history-label'
import type { StepKind } from './history-label'
import { notify } from './notice-store'
import { ToolbarButton } from './ToolbarButton'
import { redoActive, undoActive } from '#/components/editor/actions'
import { editorStore } from '#/components/editor/editor-store'
import { useSidebar } from '#/components/ui/sidebar'
import { formatTime } from '#/lib/dates'
import { formatCount } from '#/lib/format-count'
import { shortcuts } from '#/lib/shortcuts'
import {
  filesCollection,
  isOpen,
  reopenFile,
  settleContentSave,
} from '#/lib/store/files'
import {
  goToStep,
  historyDepths,
  historyStore,
  historySteps,
} from '#/lib/store/history'
import type { Step } from '#/lib/store/history'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'

const ICONS: Record<StepKind, typeof IconFile> = {
  typed: IconCursorText,
  deleted: IconBackspace,
  pasted: IconClipboard,
  edited: IconPencil,
  file: IconFile,
  folder: IconFolder,
  profile: IconUserCircle,
  pin: IconPin,
  highlight: IconHighlight,
  default: IconReplace,
  variable: IconVariable,
  theme: IconMoon,
  settings: IconSettings,
}

/** Goes to the moment right after `step`, showing the file it was typed in. */
async function visit(step: Step | null) {
  const fileId = step?.kind === 'text' ? step.fileId : null
  // A closed tab comes back first: the save of its text would close it again.
  if (fileId) await reopenFile(fileId)
  goToStep(step)
  const file = fileId ? filesCollection.get(fileId) : undefined
  // Gone with the step if its file was closed for good.
  if (!file || file.deletedAt !== null) return
  // Closed, then deleted: only now is there a file to give its tab back.
  if (!isOpen(file)) await settleContentSave()
  await showFile(file.id)
}

// Steps change in place, so what is read from them is read again for each
// `version` of the history.

function depthsAt(version: number, fileId: string | null) {
  void version
  return historyDepths(fileId)
}

/** What a step's row shows. */
function rowAt(version: number, step: Step) {
  void version
  const { done, trail, at } = step
  const state = done
    ? undefined
    : trail
      ? m.history_aside()
      : m.history_undone()
  return { ...stepLabel(step), done, state, at }
}

/** Everything done since the page opened, to go back and forth in. */
export function HistoryPanel({ onOpened }: { onOpened: () => void }) {
  const version = useSelector(historyStore, (count) => count)
  const fileId = useSelector(editorStore, (s) => s.fileId)
  const { steps, at, trimmed } = historySteps(version)
  const depth = depthsAt(version, fileId)
  return (
    <section
      aria-label={m.history_title()}
      className="flex min-h-0 flex-1 flex-col group-data-[collapsible=icon]:invisible"
    >
      <div className="flex h-9 shrink-0 items-center gap-0.5 border-b border-sidebar-border pr-1.5 pl-3.5 text-xs text-muted-foreground max-md:h-12">
        <span role="status" className="min-w-0 flex-1 truncate tabular-nums">
          {steps.length === 1
            ? m.history_count_one()
            : m.history_count({ count: formatCount(steps.length) })}
        </span>
        <ToolbarButton
          label={m.edit_undo()}
          shortcut={shortcuts.undo}
          size="icon-sm"
          disabled={!depth.undo}
          onClick={undoActive}
        >
          <IconArrowBackUp />
        </ToolbarButton>
        <ToolbarButton
          label={m.edit_redo()}
          shortcut={shortcuts.redo}
          size="icon-sm"
          disabled={!depth.redo}
          onClick={redoActive}
        >
          <IconArrowForwardUp />
        </ToolbarButton>
      </div>
      {steps.length ? (
        <StepList
          version={version}
          steps={steps}
          at={at}
          trimmed={trimmed}
          onVisit={(step) => {
            void visit(step).catch(() => notify.error(m.explorer_failed()))
            onOpened()
          }}
        />
      ) : (
        <p className="px-3.5 py-3 text-xs text-pretty text-muted-foreground">
          {m.history_empty()}
        </p>
      )}
    </section>
  )
}

/** The steps, newest first, down to where the session began. */
function StepList({
  version,
  steps,
  at,
  trimmed,
  onVisit,
}: {
  version: number
  steps: ReadonlyArray<Step>
  at: Step | null
  trimmed: boolean
  onVisit: (step: Step | null) => void
}) {
  const { isMobile } = useSidebar()
  const scroller = useRef<HTMLDivElement>(null)
  const count = steps.length + 1
  const stepAt = (index: number) => steps.at(-1 - index) ?? null
  const rowOf = (step: Step | null) =>
    step ? steps.length - 1 - steps.lastIndexOf(step) : steps.length
  const here = rowOf(at)
  // The row the arrow keys are on, once they moved off this one.
  const [focused, setFocused] = useState<Step | null | undefined>(undefined)
  const index =
    focused === undefined || (focused && !steps.includes(focused))
      ? here
      : rowOf(focused)
  const rowHeight = isMobile ? 52 : 40

  // As in the tree: a known React Compiler opt-out, and nothing it returns
  // reaches a memoized child.
  // react-doctor-disable-next-line react-hooks-js/incompatible-library
  const virtualizer = useVirtualizer({
    count,
    getScrollElement: () => scroller.current,
    estimateSize: () => rowHeight,
    getItemKey: (row) => stepAt(row)?.id ?? 'start',
    overscan: 8,
    // The tab stop stays mounted when it's scrolled away.
    rangeExtractor: (range) => {
      const indexes = defaultRangeExtractor(range)
      return indexes.includes(index)
        ? indexes
        : [...indexes, index].sort((a, b) => a - b)
    },
  })
  useEffect(() => virtualizer.measure(), [virtualizer, rowHeight])
  // Undo, redo and typing move the mark: keep it in sight.
  useEffect(
    () => virtualizer.scrollToIndex(here, { align: 'auto' }),
    [virtualizer, here, version],
  )

  // A row out of sight, as after End, takes the focus once it's mounted.
  const focusLater = useRef(false)
  useEffect(() => {
    if (!focusLater.current) return
    const row = scroller.current?.querySelector<HTMLElement>(
      `[data-index="${index}"]`,
    )
    if (!row) return
    focusLater.current = false
    row.focus({ preventScroll: true })
  })
  const focusRow = (row: number) => {
    const next = Math.min(Math.max(row, 0), count - 1)
    focusLater.current = true
    setFocused(stepAt(next))
    virtualizer.scrollToIndex(next, { align: 'auto' })
  }
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const move = {
      ArrowDown: () => focusRow(index + 1),
      ArrowUp: () => focusRow(index - 1),
      Home: () => focusRow(0),
      End: () => focusRow(count - 1),
      Enter: () => onVisit(stepAt(index)),
      ' ': () => onVisit(stepAt(index)),
    }[event.key]
    if (!move) return
    event.preventDefault()
    move()
  }

  return (
    <div
      ref={scroller}
      role="listbox"
      tabIndex={-1}
      aria-label={m.history_list()}
      className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto py-1 outline-none"
      onKeyDown={onKeyDown}
    >
      <div
        className="relative w-full"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualizer.getVirtualItems().map((item) => {
          const step = stepAt(item.index)
          return (
            <div
              key={item.key}
              role="option"
              data-index={item.index}
              aria-selected={item.index === here}
              aria-setsize={count}
              aria-posinset={item.index + 1}
              tabIndex={item.index === index ? 0 : -1}
              className={cn(
                'absolute inset-x-1.5 top-0 flex cursor-pointer items-center gap-2 rounded-md px-2 text-xs outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset',
                item.index === here && 'bg-brand/10 dark:bg-brand/16',
              )}
              style={{
                height: item.size,
                transform: `translateY(${item.start}px)`,
              }}
              onClick={() => {
                setFocused(undefined)
                onVisit(step)
              }}
            >
              {step ? (
                <StepRow version={version} step={step} />
              ) : (
                <>
                  <IconFlag className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="truncate font-medium">
                    {trimmed ? m.history_oldest() : m.history_start()}
                  </span>
                </>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function StepRow({ version, step }: { version: number; step: Step }) {
  const { kind, title, detail, code, place, done, state, at } = rowAt(
    version,
    step,
  )
  const Icon = ICONS[kind]
  return (
    <>
      <Icon className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span
          title={detail ? `${title} ${detail}` : title}
          className={cn(
            'flex min-w-0 gap-1.5',
            !done && 'text-muted-foreground',
          )}
        >
          <span className="shrink-0 font-medium">{title}</span>
          {detail && (
            <span className={cn('min-w-0 truncate', code && 'font-mono')}>
              {detail}
            </span>
          )}
        </span>
        <span className="flex min-w-0 gap-1.5 text-[11px] text-muted-foreground">
          <span className="min-w-0 truncate">
            {[state, place].filter(Boolean).join(' · ')}
          </span>
          <time
            dateTime={new Date(at).toISOString()}
            className="ml-auto shrink-0 tabular-nums"
          >
            {formatTime(at, getLocale())}
          </time>
        </span>
      </span>
    </>
  )
}
