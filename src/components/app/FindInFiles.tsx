import { useState } from 'react'

import { useFileSearch } from './use-file-search'
import { FILE_LIMIT, TOTAL_LIMIT } from './file-search'
import type { FileMatch, SearchResults } from './file-search'
import type { SearchScope } from './search-folders'
import { SearchFilters } from './SearchFilters'
import { FileIcon } from './FileIcon'
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '#/components/ui/command'
import { Kbd } from '#/components/ui/kbd'
import { m } from '#/paraglide/messages'

export function FindInFiles({
  onSelect,
}: {
  onSelect: (match: FileMatch) => void
}) {
  const [query, setQuery] = useState('')
  const [matchCase, setMatchCase] = useState(false)
  const [wholeWord, setWholeWord] = useState(false)
  const [scope, setScope] = useState<SearchScope>('all')
  const { results, pending, skipped, failed } = useFileSearch(scope, {
    query,
    matchCase,
    wholeWord,
  })
  const message = statusMessage(failed, query, !!results?.count, pending, scope)
  const label = scope === 'all' ? m.find_in_files() : m.find_open_files()
  return (
    <Command shouldFilter={false} label={label} loop>
      <CommandInput
        autoFocus
        value={query}
        onValueChange={setQuery}
        placeholder={m.find_placeholder()}
        aria-label={m.find_placeholder()}
      />
      <SearchFilters
        scope={scope}
        onScopeChange={setScope}
        wholeWord={wholeWord}
        onWholeWordChange={setWholeWord}
        matchCase={matchCase}
        onMatchCaseChange={setMatchCase}
      />
      <CommandList className="h-[min(22rem,48dvh)] max-h-none">
        {message && (
          <p
            role="status"
            className="px-4 py-6 text-center text-xs text-muted-foreground"
          >
            {message}
          </p>
        )}
        {results?.groups.map((group) => (
          <ResultGroup key={group.id} group={group} onSelect={onSelect} />
        ))}
        {query && !failed && pending && !!results?.count && (
          <p role="status" className="px-3 py-2 text-xs text-muted-foreground">
            {m.find_searching()}
          </p>
        )}
        {query && skipped && (
          <p role="status" className="px-3 py-2 text-xs text-muted-foreground">
            {m.find_skipped()}
          </p>
        )}
        {results?.limited && (
          <p className="px-3 py-2 text-xs text-muted-foreground">
            {m.find_limit({ perFile: FILE_LIMIT, total: TOTAL_LIMIT })}
          </p>
        )}
      </CommandList>
      <div className="flex items-center gap-4 border-t px-3 py-2 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd>
          {m.palette_hint_navigate()}
        </span>
        <span className="flex items-center gap-1">
          <Kbd>↵</Kbd>
          {m.notice_go_to()}
        </span>
        <span className="ml-auto flex items-center gap-1">
          <Kbd>Esc</Kbd>
          {m.palette_hint_close()}
        </span>
      </div>
    </Command>
  )
}

type SearchGroup = SearchResults['groups'][number]

function statusMessage(
  failed: boolean,
  query: string,
  found: boolean,
  pending: boolean,
  scope: SearchScope,
) {
  if (failed) return m.find_failed()
  if (!query) return scope === 'tabs' ? m.find_tabs_hint() : m.find_hint()
  if (found) return null
  return pending ? m.find_searching() : m.find_empty()
}

/** One file's matches, under its name. */
function ResultGroup({
  group,
  onSelect,
}: {
  group: SearchGroup
  onSelect: (match: FileMatch) => void
}) {
  return (
    <CommandGroup
      value={group.id}
      heading={
        <span className="flex min-w-0 items-center gap-2 [&_svg]:size-3.5">
          <FileIcon file={{ name: group.name, empty: false }} />
          <span title={group.name} className="truncate">
            {group.name}
          </span>
        </span>
      }
    >
      {group.hits.map((hit) => (
        <CommandItem
          key={hit.from}
          value={`${group.id}:${hit.from}`}
          onSelect={() => onSelect(hit)}
          className="gap-3 py-1.5 font-mono [&>svg]:hidden"
        >
          <span
            className="min-w-8 shrink-0 text-right text-muted-foreground tabular-nums"
            aria-label={m.find_line({ line: hit.line })}
          >
            {hit.line}
          </span>
          <span className="truncate whitespace-pre">
            {hit.before}
            <mark className="search-hit">{hit.text}</mark>
            {hit.after}
          </span>
        </CommandItem>
      ))}
    </CommandGroup>
  )
}
