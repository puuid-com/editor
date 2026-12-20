import {
  IconAdjustmentsHorizontal,
  IconAlertTriangle,
  IconArrowsExchange,
  IconChevronDown,
  IconChevronUp,
  IconLayoutColumns,
  IconLayoutRows,
} from '@tabler/icons-react'
import { useHotkey } from '@tanstack/react-hotkeys'
import { useSelector } from '@tanstack/react-store'
import { useMemo, useRef, useState } from 'react'

import { DiffBody } from './DiffBody'
import { SideSyntax, syntaxRules } from './highlight'
import { FileIcon } from '#/components/app/FileIcon'
import { claspClass } from '#/components/app/seam'
import { ToolbarButton } from '#/components/app/ToolbarButton'
import {
  endCompare,
  setCompareIgnoreFormatting,
  setCompareIgnoreWhitespace,
  swapCompare,
  uiStore,
} from '#/components/app/ui-store'
import { getView } from '#/components/editor/editor-store'
import { editorPrefs, setDiffLayout } from '#/components/editor/word-wrap'
import { Button } from '#/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '#/components/ui/empty'
import { useFileContent } from '#/hooks/use-files'
import { useHighlights } from '#/hooks/use-highlights'
import { useFormatSettings } from '#/hooks/use-profiles'
import { compareTexts } from '#/lib/compare'
import { diffLines, diffRows, reveal } from '#/lib/diff'
import { languageOf } from '#/lib/document'
import { shortcuts } from '#/lib/shortcuts'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { DiffNavigation } from './DiffBody'
import type { DiffLayout } from '#/components/editor/word-wrap'
import type { CompareSide } from '#/lib/compare'
import type { FileDiff, Reveal, Revealed } from '#/lib/diff'

/** Ends the comparison and hands focus back to the editor. */
function closeCompare() {
  endCompare()
  requestAnimationFrame(() => getView()?.focus())
}

/**
 * The active file's changes against another open tab, shown in place of the
 * editor as git shows a diff. The other tab is the original, so what the
 * active file adds reads as added, until the sides are swapped.
 */
export function CompareView({
  fileId,
  otherId,
  wide,
}: {
  fileId: string
  otherId: string
  /** Room for the two sides next to each other. */
  wide: boolean
}) {
  const file = useFileContent(fileId)
  const other = useFileContent(otherId)
  const swapped = useSelector(uiStore, (s) => s.compareSwapped)

  useHotkey(
    'Escape',
    (e) => {
      // Dialogs, menus and the search panel close themselves first.
      if (e.defaultPrevented) return
      if ((e.target as HTMLElement).closest('input, textarea, select')) return
      closeCompare()
    },
    { ignoreInputs: false, preventDefault: false },
  )

  if (!file || !other) return null
  return (
    <CompareFiles
      original={swapped ? file : other}
      changed={swapped ? other : file}
      wide={wide}
    />
  )
}

/** The formatting options both sides share when formatting is ignored. */
function useCompareTexts(original: CompareSide, changed: CompareSide) {
  const ignoreFormatting = useSelector(
    uiStore,
    (s) => s.compareIgnoreFormatting,
  )
  const format = useFormatSettings()
  const highlights = useHighlights()
  const first = format.highlightedFirst
    ? highlights.filter((r) => r.enabled).map((r) => r.tag)
    : []
  const firstKey = first.join('\n')
  const orderKey = format.customOrder.join('\n')
  // Formatting large files is the costly part; only redo it when an input
  // changes. The pieces are listed one by one, as query rows are new objects.
  const { name: nameA, content: contentA } = original
  const { name: nameB, content: contentB } = changed
  return useMemo(
    () =>
      compareTexts(
        { name: nameA, content: contentA },
        { name: nameB, content: contentB },
        ignoreFormatting,
        {
          removeEmptyLines: format.removeEmptyLines,
          joinLines: format.joinLines,
          trimVars: format.trimVars,
          sort: format.sort,
          order: orderKey ? orderKey.split('\n') : [],
          first: firstKey ? firstKey.split('\n') : [],
        },
      ),
    [
      nameA,
      contentA,
      nameB,
      contentB,
      ignoreFormatting,
      format.removeEmptyLines,
      format.joinLines,
      format.trimVars,
      format.sort,
      orderKey,
      firstKey,
    ],
  )
}

const NOTHING_REVEALED: Revealed = new Map()

function CompareFiles({
  original,
  changed,
  wide,
}: {
  original: CompareSide
  changed: CompareSide
  wide: boolean
}) {
  const texts = useCompareTexts(original, changed)
  const ignoreFormatting = useSelector(
    uiStore,
    (s) => s.compareIgnoreFormatting,
  )
  const ignoreWhitespace = useSelector(
    uiStore,
    (s) => s.compareIgnoreWhitespace,
  )
  const preferred = useSelector(editorPrefs, (s) => s.diffLayout)
  const wrap = useSelector(editorPrefs, (s) => s.wordWrap)
  const layout: DiffLayout = wide ? preferred : 'unified'

  const fileDiff = useMemo(
    () => diffLines(texts.a, texts.b, ignoreWhitespace),
    [texts.a, texts.b, ignoreWhitespace],
  )
  // Opened folds belong to one diff; a new one starts folded.
  const [opened, setOpened] = useState<{
    diff: FileDiff
    revealed: Revealed
  }>({ diff: fileDiff, revealed: NOTHING_REVEALED })
  const revealed = opened.diff === fileDiff ? opened.revealed : NOTHING_REVEALED
  const rows = useMemo(
    () => diffRows(fileDiff, layout, revealed, ignoreWhitespace),
    [fileDiff, layout, revealed, ignoreWhitespace],
  )
  const onReveal = (gap: number, way: Reveal) =>
    setOpened({ diff: fileDiff, revealed: reveal(revealed, gap, way) })

  const languageA = languageOf(original.name, texts.a)
  const languageB = languageOf(changed.name, texts.b)
  const syntaxA = useMemo(
    () => new SideSyntax(fileDiff.a, languageA),
    [fileDiff.a, languageA],
  )
  const syntaxB = useMemo(
    () => new SideSyntax(fileDiff.b, languageB),
    [fileDiff.b, languageB],
  )

  const nav = useRef<DiffNavigation>(null)
  const changes = fileDiff.changes.length
  useHotkey(shortcuts.nextChange.hotkey, () => nav.current?.next(), {
    enabled: changes > 0,
  })
  useHotkey(shortcuts.previousChange.hotkey, () => nav.current?.previous(), {
    enabled: changes > 0,
  })

  return (
    <section
      aria-label={m.compare_label({ a: original.name, b: changed.name })}
      className="@container flex h-full min-h-0 flex-col"
    >
      {/* The editor's syntax colours, even with no editor on the page. */}
      <style>{syntaxRules}</style>
      {/* The files' names take their own line where one can't hold it all. */}
      <header className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b px-3 py-1.5 @xl:grid @xl:h-12 @xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] @xl:py-0 @xl:md:h-10">
        <SideName
          name={original.name}
          count={fileDiff.removed}
          side="removed"
        />
        <div
          role="toolbar"
          aria-label={m.compare_changes({ count: changes })}
          className={claspClass}
        >
          <ToolbarButton
            label={m.compare_previous()}
            shortcut={shortcuts.previousChange}
            disabled={!changes}
            onClick={() => nav.current?.previous()}
          >
            <IconChevronUp />
          </ToolbarButton>
          <span aria-live="polite" className="px-1 tabular-nums">
            <span className="sr-only">
              {changes
                ? m.compare_stats({
                    added: fileDiff.added,
                    removed: fileDiff.removed,
                    count: changes,
                  })
                : m.compare_no_changes()}
            </span>
            <span aria-hidden className="font-medium">
              {changes
                ? m.compare_changes({ count: changes })
                : m.compare_no_changes()}
            </span>
          </span>
          <ToolbarButton
            label={m.compare_next()}
            shortcut={shortcuts.nextChange}
            disabled={!changes}
            onClick={() => nav.current?.next()}
          >
            <IconChevronDown />
          </ToolbarButton>
          <span aria-hidden className="mx-0.5 h-3.5 w-px bg-border" />
          <ToolbarButton
            label={m.compare_swap()}
            hint={m.compare_swap_hint()}
            onClick={swapCompare}
          >
            <IconArrowsExchange />
          </ToolbarButton>
        </div>
        <div className="contents min-w-0 items-center gap-1 @xl:flex">
          <SideName name={changed.name} count={fileDiff.added} side="added" />
          <div className="-mr-1 ml-auto flex shrink-0 items-center gap-1">
            <CompareOptions
              layout={wide ? layout : null}
              ignoreWhitespace={ignoreWhitespace}
              ignoreFormatting={ignoreFormatting}
            />
            <Button
              variant="secondary"
              size="sm"
              aria-label={m.compare_close()}
              className="max-md:h-11"
              onClick={closeCompare}
            >
              {m.compare_done()}
            </Button>
          </div>
        </div>
      </header>
      {texts.unparsed !== null && (
        <p className="flex shrink-0 items-center gap-1.5 border-b bg-muted/50 px-3 py-1.5 text-[11px]">
          <IconAlertTriangle className="size-3.5 shrink-0" />
          <span className="truncate">
            {m.compare_unparsed({ name: texts.unparsed })}
          </span>
        </p>
      )}
      {changes ? (
        <DiffBody
          diff={rows}
          a={fileDiff.a}
          b={fileDiff.b}
          syntaxA={syntaxA}
          syntaxB={syntaxB}
          layout={layout}
          wrap={wrap}
          label={m.compare_lines()}
          onReveal={onReveal}
          navRef={nav}
        />
      ) : (
        <Empty className="flex-1">
          <EmptyHeader>
            <EmptyTitle>{m.compare_no_changes()}</EmptyTitle>
            <EmptyDescription>
              {ignoreFormatting || ignoreWhitespace
                ? m.compare_identical_ignoring()
                : m.compare_identical()}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </section>
  )
}

/** How the comparison reads: in two columns or one, and what it leaves out. */
function CompareOptions({
  layout,
  ignoreWhitespace,
  ignoreFormatting,
}: {
  /** The columns in use, or nothing where there's only room for one. */
  layout: DiffLayout | null
  ignoreWhitespace: boolean
  ignoreFormatting: boolean
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <ToolbarButton label={m.compare_options()} size="icon-sm">
          <IconAdjustmentsHorizontal />
        </ToolbarButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        {layout && (
          <>
            <DropdownMenuRadioGroup
              value={layout}
              onValueChange={(value) => setDiffLayout(value as DiffLayout)}
            >
              <DropdownMenuRadioItem value="split">
                <IconLayoutColumns />
                {m.compare_split()}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="unified">
                <IconLayoutRows />
                {m.compare_unified()}
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuCheckboxItem
          checked={ignoreWhitespace}
          onCheckedChange={setCompareIgnoreWhitespace}
        >
          {m.compare_ignore_whitespace()}
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem
          checked={ignoreFormatting}
          onCheckedChange={setCompareIgnoreFormatting}
        >
          {m.compare_ignore_formatting()}
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** A side's file, with how many of its lines the other one doesn't have. */
function SideName({
  name,
  count,
  side,
}: {
  name: string
  count: number
  side: 'removed' | 'added'
}) {
  return (
    <div
      className="order-1 flex min-w-0 flex-1 basis-2/5 items-center gap-2 @xl:order-0 @xl:flex-initial @xl:basis-auto"
      title={name}
    >
      <span className="contents [&>svg]:size-4 [&>svg]:shrink-0">
        <FileIcon file={{ name, empty: false }} />
      </span>
      <span className="truncate text-xs font-medium">{name}</span>
      {count > 0 && (
        <span
          aria-hidden
          className={cn(
            'font-mono text-[11px] font-medium tabular-nums',
            side === 'removed' ? 'text-destructive' : 'text-(--hl-green)',
          )}
        >
          {side === 'removed' ? '−' : '+'}
          {count}
        </span>
      )}
    </div>
  )
}
