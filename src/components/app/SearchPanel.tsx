import {
  IconChevronDown,
  IconChevronRight,
  IconFilter,
  IconFold,
  IconFoldDown,
  IconSearch,
} from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual'
import { useEffect, useMemo, useRef, useState } from 'react'

import { FileIcon } from './FileIcon'
import { MATCH_LIMIT, searchPattern } from './file-search'
import type { FileMatch, SearchGroup } from './file-search'
import { openSearchMatch } from './search-match'
import { leadIn, searchRowAction, searchRows } from './search-rows'
import type { SearchRow } from './search-rows'
import { SearchOptions } from './SearchOptions'
import {
  foldFiles,
  searchFocused,
  searchStore,
  updateSearch,
} from './search-store'
import type { SearchScope } from './search-store'
import { ToolbarButton } from './ToolbarButton'
import { useFileSearch } from './use-file-search'
import { focusFileView } from '#/components/editor/editor-store'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '#/components/ui/input-group'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { useSidebar } from '#/components/ui/sidebar'
import { baseName, parentPath } from '#/lib/disk-tree'
import { formatCount } from '#/lib/format-count'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'

const fieldClass =
  'h-7 border-transparent bg-foreground/5 shadow-none has-[[data-slot=input-group-control]:focus-visible]:bg-background max-md:h-10 dark:bg-foreground/7'

/** Finds text in the files, and keeps every match listed while you work through them. */
export function SearchPanel({
  activeId,
  onOpened,
}: {
  activeId: string | null
  onOpened: () => void
}) {
  const { scope, only, folded, asked, query, matchCase, wholeWord, regexp } =
    useSelector(searchStore, (state) => state)
  const terms = { query, matchCase, wholeWord, regexp }
  const { groups, pending, skipped, limited, failed } = useFileSearch(
    scope,
    only,
    activeId,
    terms,
  )
  const [filtering, setFiltering] = useState(only !== '')
  const field = useRef<HTMLInputElement>(null)
  const list = useRef<{ focusFirst: () => void }>(null)
  useEffect(() => {
    if (!asked) return
    field.current?.focus()
    field.current?.select()
    searchFocused()
  }, [asked])

  const invalid = !!terms.query && !searchPattern(terms)
  const count = groups.reduce((sum, group) => sum + group.hits.length, 0)
  const allFolded = groups.every((group) => folded.has(group.id))
  return (
    <search className="flex min-h-0 flex-1 flex-col group-data-[collapsible=icon]:invisible">
      <div className="flex flex-col gap-1.5 border-b border-sidebar-border px-2 pt-1.5 pb-2">
        <InputGroup className={fieldClass}>
          <InputGroupAddon>
            <IconSearch />
          </InputGroupAddon>
          <InputGroupInput
            ref={field}
            autoComplete="off"
            spellCheck={false}
            aria-label={m.find_placeholder()}
            aria-invalid={invalid || undefined}
            placeholder={m.find_placeholder()}
            value={terms.query}
            onChange={(event) =>
              updateSearch({ query: event.target.value, folded: new Set() })
            }
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return
              if (event.key === 'ArrowDown' || event.key === 'Enter') {
                event.preventDefault()
                list.current?.focusFirst()
              } else if (event.key === 'Escape' && activeId) {
                event.preventDefault()
                focusFileView(activeId)
              }
            }}
            className="font-mono text-xs md:text-xs"
          />
          <InputGroupAddon align="inline-end" className="gap-0.5 py-0 pr-1">
            <SearchOptions
              matchCase={terms.matchCase}
              wholeWord={terms.wholeWord}
              regexp={terms.regexp}
              onChange={updateSearch}
            />
          </InputGroupAddon>
        </InputGroup>
        <div className="flex items-center gap-1">
          <ScopePicker scope={scope} />
          <ToolbarButton
            label={m.find_only()}
            hint={m.find_only_hint()}
            size="icon-sm"
            aria-pressed={filtering}
            className="shrink-0 text-muted-foreground max-md:size-10 aria-pressed:bg-brand/15 aria-pressed:text-brand"
            onClick={() => {
              setFiltering(!filtering)
              if (filtering) updateSearch({ only: '' })
            }}
          >
            <IconFilter />
          </ToolbarButton>
        </div>
        {filtering && <OnlyField only={only} />}
      </div>
      <div className="flex h-8 shrink-0 items-center gap-1 pr-2 pl-3.5 text-xs text-muted-foreground max-md:h-11">
        <span
          role="status"
          className={cn(
            'min-w-0 flex-1 truncate tabular-nums',
            (invalid || failed) && 'text-destructive',
          )}
        >
          {invalid
            ? m.search_invalid()
            : statusText({
                failed,
                query: terms.query,
                count,
                files: groups.length,
                pending,
                limited,
              })}
        </span>
        {groups.length > 0 && (
          <ToolbarButton
            label={allFolded ? m.find_unfold_all() : m.find_fold_all()}
            hint={allFolded ? m.find_unfold_hint() : m.find_fold_hint()}
            onClick={() =>
              foldFiles(new Set(allFolded ? [] : groups.map(({ id }) => id)))
            }
          >
            {allFolded ? <IconFoldDown /> : <IconFold />}
          </ToolbarButton>
        )}
      </div>
      {(limited || (skipped && !!terms.query)) && (
        <p className="px-3.5 pb-2 text-xs text-muted-foreground">
          {limited
            ? m.find_limit({ total: formatCount(MATCH_LIMIT) })
            : m.find_skipped()}
        </p>
      )}
      <SearchResults
        ref={list}
        groups={groups}
        folded={folded}
        stale={pending}
        onField={() => field.current?.focus()}
        onOpened={onOpened}
      />
    </search>
  )
}

/** Which files to search, focused as it shows. */
function OnlyField({ only }: { only: string }) {
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => field.current?.focus(), [])
  return (
    <InputGroup className={fieldClass}>
      <InputGroupInput
        ref={field}
        autoComplete="off"
        spellCheck={false}
        aria-label={m.find_only()}
        placeholder={m.find_only_placeholder()}
        value={only}
        onChange={(event) => updateSearch({ only: event.target.value })}
        className="font-mono text-xs md:text-xs"
      />
    </InputGroup>
  )
}

function statusText({
  failed,
  query,
  count,
  files,
  pending,
  limited,
}: {
  failed: boolean
  query: string
  count: number
  files: number
  pending: boolean
  limited: boolean
}) {
  if (failed) return m.find_failed()
  if (!query) return m.find_hint()
  if (!count) return pending ? m.find_searching() : m.find_empty()
  if (count === 1) return m.find_total_one()
  const total = `${formatCount(count)}${limited ? '+' : ''}`
  if (files === 1) return m.find_total_file({ count: total })
  return m.find_total({ count: total, files: formatCount(files) })
}

const scopes: Array<{ value: SearchScope; label: () => string }> = [
  { value: 'file', label: m.find_this_file },
  { value: 'tabs', label: m.palette_files },
  { value: 'all', label: m.find_all },
]

function ScopePicker({ scope }: { scope: SearchScope }) {
  return (
    <ToggleGroup
      type="single"
      size="sm"
      spacing={0}
      aria-label={m.find_scope()}
      value={scope}
      onValueChange={(value) => {
        const next = scopes.find((option) => option.value === value)
        if (next) updateSearch({ scope: next.value })
      }}
      className="h-7 min-w-0 flex-1 bg-foreground/5 p-0.5 max-md:h-10 dark:bg-foreground/7"
    >
      {scopes.map(({ value, label }) => (
        <ToggleGroupItem
          key={value}
          value={value}
          className="h-full min-w-0 flex-1 rounded-sm! px-1! text-muted-foreground data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-xs dark:data-[state=on]:bg-foreground/12"
        >
          <span className="truncate">{label()}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

function SearchResults({
  ref,
  groups,
  folded,
  stale,
  onField,
  onOpened,
}: {
  ref: React.Ref<{ focusFirst: () => void }>
  groups: ReadonlyArray<SearchGroup>
  folded: ReadonlySet<string>
  /** Newer results are on their way. */
  stale: boolean
  onField: () => void
  onOpened: () => void
}) {
  const { isMobile, width } = useSidebar()
  const scroller = useRef<HTMLDivElement>(null)
  // The row last gone to: the one Tab lands on.
  const [current, setCurrent] = useState<string | null>(null)
  const rows = useMemo(() => searchRows(groups, folded), [groups, folded])
  const activeIndex = Math.max(
    0,
    rows.findIndex((row) => row.key === current),
  )
  const rowHeight = isMobile ? 40 : 24
  // A third of the line, at about 7px a character, goes to what's before.
  const room = Math.round(((isMobile ? 18 : width) * 16 - 70) / 7 / 3)

  // As in the tree: a known React Compiler opt-out, and nothing it returns
  // reaches a memoized child.
  // react-doctor-disable-next-line react-hooks-js/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => rowHeight,
    getItemKey: (index) => rows[index].key,
    overscan: 12,
    // The tab stop stays mounted when it's scrolled away.
    rangeExtractor: (range) => {
      const indexes = defaultRangeExtractor(range)
      if (activeIndex >= rows.length || indexes.includes(activeIndex))
        return indexes
      return [...indexes, activeIndex].sort((a, b) => a - b)
    },
  })
  useEffect(() => virtualizer.measure(), [virtualizer, rowHeight])

  const rowElement = (index: number) =>
    scroller.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)
  // A row out of sight, as after End, takes the focus once it's mounted.
  const focusLater = useRef(false)
  useEffect(() => {
    const row = focusLater.current && rowElement(activeIndex)
    if (!row) return
    focusLater.current = false
    row.focus({ preventScroll: true })
  })
  const focusRow = (index: number) => {
    const row = rows.at(index)
    if (!row) return
    setCurrent(row.key)
    virtualizer.scrollToIndex(index, { align: 'auto' })
    const element = rowElement(index)
    focusLater.current = !element
    element?.focus({ preventScroll: true })
  }
  const focusFirst = () => focusRow(rows.at(0)?.hit === null ? 1 : 0)
  useEffect(() => {
    if (typeof ref === 'function') ref({ focusFirst })
    else if (ref) ref.current = { focusFirst }
  })

  const fold = (id: string, away: boolean) => {
    const next = new Set(folded)
    if (away) next.add(id)
    else next.delete(id)
    foldFiles(next)
  }
  const open = (group: SearchGroup, hit: FileMatch) => {
    void openSearchMatch(group, hit)
    onOpened()
  }
  const press = (row: SearchRow) => {
    setCurrent(row.key)
    if (row.hit) open(row.group, row.hit)
    else fold(row.group.id, row.open)
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const action = searchRowAction(rows, activeIndex, event.key)
    if (!action) return
    event.preventDefault()
    if (action.type === 'field') onField()
    else if (action.type === 'focus') focusRow(action.index)
    else press(rows[activeIndex])
  }

  if (!rows.length) return <div className="flex-1" />
  return (
    <div
      ref={scroller}
      role="tree"
      tabIndex={-1}
      aria-label={m.find_results()}
      aria-busy={stale}
      className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto outline-none"
      onKeyDown={onKeyDown}
    >
      <div
        className="relative w-full"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualizer.getVirtualItems().map((item) => {
          const row = rows[item.index]
          return (
            <div
              key={item.key}
              role="treeitem"
              data-index={item.index}
              aria-level={row.hit ? 2 : 1}
              aria-expanded={row.hit ? undefined : row.open}
              aria-selected={row.key === current}
              tabIndex={item.index === activeIndex ? 0 : -1}
              className={cn(
                'absolute inset-x-1.5 top-0 flex cursor-pointer items-center gap-1.5 rounded-md px-1.5 text-xs outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset',
                row.hit &&
                  row.key === current &&
                  'bg-brand/10 dark:bg-brand/16',
              )}
              style={{
                height: item.size,
                transform: `translateY(${item.start}px)`,
              }}
              onClick={() => press(row)}
            >
              {row.hit ? (
                <MatchRow hit={row.hit} room={room} />
              ) : (
                <FileRow group={row.group} open={row.open} />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function FileRow({ group, open }: { group: SearchGroup; open: boolean }) {
  const folder = parentPath(group.name)
  return (
    <>
      <span className="flex shrink-0 text-muted-foreground [&_svg]:size-3.5">
        {open ? <IconChevronDown /> : <IconChevronRight />}
      </span>
      <span className="flex shrink-0 [&_svg]:size-3.5">
        <FileIcon file={{ name: group.name, empty: false }} />
      </span>
      <span title={group.name} className="flex min-w-0 flex-1 gap-1.5">
        <span className="shrink-0 truncate font-medium max-w-full">
          {baseName(group.name)}
        </span>
        {folder && (
          <span className="min-w-0 truncate text-muted-foreground">
            {folder}
          </span>
        )}
      </span>
      <span className="shrink-0 rounded-full bg-foreground/7 px-1.5 text-[11px] leading-4.5 text-muted-foreground tabular-nums">
        {formatCount(group.hits.length)}
      </span>
    </>
  )
}

function MatchRow({ hit, room }: { hit: FileMatch; room: number }) {
  return (
    <>
      <span
        aria-label={m.find_line({ line: hit.line })}
        className="min-w-8 shrink-0 text-right font-mono text-[11px] text-muted-foreground tabular-nums"
      >
        {hit.line}
      </span>
      <span
        title={`${hit.before}${hit.text}${hit.after}`.trim()}
        className="min-w-0 truncate font-mono whitespace-pre text-muted-foreground"
      >
        {leadIn(hit.before, room)}
        <mark className="search-hit text-foreground">{hit.text}</mark>
        {hit.after}
      </span>
    </>
  )
}
