import {
  closeSearchPanel,
  findNext,
  findPrevious,
  replaceAll,
  replaceNext,
  selectMatches,
} from '@codemirror/search'
import {
  IconChevronDown,
  IconChevronRight,
  IconArrowDown,
  IconArrowUp,
  IconListSearch,
  IconSelectAll,
  IconX,
} from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import { useEffect, useEffectEvent, useRef } from 'react'
import { createPortal } from 'react-dom'

import { fileIdField } from './file-id'
import { CURSOR_LIMIT, findPanels, findPrefs, setFindPrefs } from './find'
import type { FindPanel } from './find'
import type { SearchQuery } from '@codemirror/search'
import { SearchOptions } from '#/components/app/SearchOptions'
import { ToolbarButton } from '#/components/app/ToolbarButton'
import { notify } from '#/components/app/notice-store'
import {
  followFind,
  openSearch,
  searchStore,
  stopFollowing,
  updateFollowed,
} from '#/components/app/search-store'
import { Button } from '#/components/ui/button'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '#/components/ui/input-group'
import { useSidebar } from '#/components/ui/sidebar'
import { formatCount } from '#/lib/format-count'
import { shortcuts } from '#/lib/shortcuts'
import { setActive } from '#/lib/store/session'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'

/**
 * The find bar of each editor that has one open, inside its panel. The sidebar
 * lists what the bar finds for as long as one is open.
 */
export function FindBars() {
  const panels = useSelector(findPanels, (all) => all)
  const { setOpen } = useSidebar()
  const hideList = useEffectEvent(() => {
    if (stopFollowing() && findPrefs.state.expanded) setOpen(false)
    setFindPrefs({ expanded: false })
  })
  const finding = panels.length > 0
  useEffect(() => {
    if (!finding) hideList()
  }, [finding])
  return panels.map((panel) =>
    createPortal(<FindBar panel={panel} />, panel.dom, String(panel.key)),
  )
}

const searchTerms = (query: SearchQuery) => ({
  query: query.search,
  matchCase: query.caseSensitive,
  wholeWord: query.wholeWord,
  regexp: query.regexp,
})

const fieldClass =
  'h-7 bg-background shadow-none max-md:h-10 has-[[data-slot=input-group-control]:focus-visible]:border-brand has-[[data-slot=input-group-control]:focus-visible]:ring-brand/30'

function FindBar({ panel }: { panel: FindPanel }) {
  const { view } = panel
  const { query, count, more, current, asked } = useSelector(
    panel.info,
    (info) => info,
  )
  const replacing = useSelector(findPrefs, (prefs) => prefs.replacing)
  const listed = useSelector(searchStore, (search) => search.before !== null)
  const { isMobile, open: sidebarOpen, setOpen } = useSidebar()
  const field = useRef<HTMLInputElement>(null)
  const onAsk = useEffectEvent(() => {
    field.current?.focus()
    field.current?.select()
    // On a phone the list would cover the file.
    if (isMobile || !followFind(searchTerms(query)) || sidebarOpen) return
    setFindPrefs({ expanded: true })
    setOpen(true)
  })
  useEffect(() => {
    if (asked) onAsk()
  }, [asked])
  useEffect(() => updateFollowed(searchTerms(query)), [query])

  const invalid = !!query.search && !query.valid
  const none = !invalid && !!query.search && count === 0
  const onReplaceAll = () => {
    if (replaceAll(view))
      notify.success(m.search_replaced({ count: formatCount(count) }))
  }
  return (
    <search
      aria-label={m.search_find()}
      className="flex items-start gap-1 bg-chrome px-2 py-1.5 text-xs"
      onFocus={() => {
        const id = view.state.field(fileIdField, false)
        if (id) setActive(id)
      }}
    >
      <ToolbarButton
        label={m.search_replace_toggle()}
        aria-expanded={replacing}
        size="icon-sm"
        className="shrink-0 text-muted-foreground max-md:size-10"
        onClick={() => setFindPrefs({ replacing: !replacing })}
      >
        {replacing ? <IconChevronDown /> : <IconChevronRight />}
      </ToolbarButton>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-x-1 gap-y-1.5">
          <InputGroup
            className={cn(fieldClass, 'w-auto max-w-md min-w-44 flex-1')}
          >
            <InputGroupInput
              ref={field}
              // Where CodeMirror looks for the field.
              {...{ 'main-field': 'true' }}
              autoComplete="off"
              spellCheck={false}
              aria-label={m.search_find()}
              aria-invalid={invalid || undefined}
              placeholder={m.search_find()}
              value={query.search}
              onChange={(event) => panel.search({ search: event.target.value })}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.nativeEvent.isComposing)
                  return
                event.preventDefault()
                if (event.altKey) {
                  if (selectMatches(view)) view.focus()
                } else if (event.shiftKey) findPrevious(view)
                else findNext(view)
              }}
              className="font-mono text-xs md:text-xs"
            />
            <InputGroupAddon align="inline-end" className="gap-0.5 py-0 pr-1">
              <SearchOptions
                matchCase={query.caseSensitive}
                wholeWord={query.wholeWord}
                regexp={query.regexp}
                onChange={({ matchCase, ...options }) =>
                  panel.search({
                    ...options,
                    ...(matchCase !== undefined && {
                      caseSensitive: matchCase,
                    }),
                  })
                }
              />
            </InputGroupAddon>
          </InputGroup>
          <span
            role="status"
            className={cn(
              'min-w-20 px-1.5 whitespace-nowrap text-muted-foreground tabular-nums',
              (none || invalid) && 'text-destructive',
            )}
          >
            {invalid
              ? m.search_invalid()
              : query.search
                ? countLabel(count, more, current)
                : null}
          </span>
          <ToolbarButton
            label={m.search_previous()}
            shortcut={shortcuts.findPrevious}
            size="icon-sm"
            className="text-muted-foreground max-md:size-10"
            disabled={!count}
            onClick={() => findPrevious(view)}
          >
            <IconArrowUp />
          </ToolbarButton>
          <ToolbarButton
            label={m.search_next()}
            shortcut={shortcuts.findNext}
            size="icon-sm"
            className="text-muted-foreground max-md:size-10"
            disabled={!count}
            onClick={() => findNext(view)}
          >
            <IconArrowDown />
          </ToolbarButton>
          <ToolbarButton
            label={m.search_all()}
            hint={m.search_all_hint()}
            size="icon-sm"
            className="text-muted-foreground max-md:size-10"
            disabled={!count || count > CURSOR_LIMIT}
            onClick={() => {
              if (selectMatches(view)) view.focus()
            }}
          >
            <IconSelectAll />
          </ToolbarButton>
          {!listed && (
            <Button
              variant="ghost"
              size="sm"
              className="px-2 text-muted-foreground max-md:h-10"
              disabled={!count}
              onClick={() =>
                openSearch({ ...searchTerms(query), scope: 'file' })
              }
            >
              <IconListSearch />
              {m.search_list()}
            </Button>
          )}
        </div>
        {replacing && (
          <div className="flex flex-wrap items-center gap-x-1 gap-y-1.5">
            <InputGroup
              className={cn(fieldClass, 'w-auto max-w-md min-w-44 flex-1')}
            >
              <InputGroupInput
                autoComplete="off"
                spellCheck={false}
                aria-label={m.search_replace_with()}
                placeholder={m.search_replace_with()}
                value={query.replace}
                onChange={(event) =>
                  panel.search({ replace: event.target.value })
                }
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' || event.nativeEvent.isComposing)
                    return
                  event.preventDefault()
                  replaceNext(view)
                }}
                className="font-mono text-xs md:text-xs"
              />
            </InputGroup>
            <Button
              variant="outline"
              size="sm"
              className="max-md:h-10"
              disabled={!count}
              onClick={() => replaceNext(view)}
            >
              {m.search_replace()}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="max-md:h-10"
              disabled={!count}
              onClick={onReplaceAll}
            >
              {m.search_replace_all()}
            </Button>
          </div>
        )}
      </div>
      <ToolbarButton
        label={m.palette_hint_close()}
        size="icon-sm"
        className="shrink-0 text-muted-foreground max-md:size-10"
        onClick={() => {
          closeSearchPanel(view)
          view.focus()
        }}
      >
        <IconX />
      </ToolbarButton>
    </search>
  )
}

function countLabel(count: number, more: boolean, current: number) {
  if (!count) return m.search_none()
  const total = `${formatCount(count)}${more ? '+' : ''}`
  return current
    ? m.search_position({ current: formatCount(current), total })
    : count === 1
      ? m.search_count_one()
      : m.search_count({ count: total })
}
