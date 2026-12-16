import { IconLetterCase } from '@tabler/icons-react'
import type { KeyboardEvent, MouseEvent } from 'react'

import type { SearchScope } from './search-folders'
import { Toggle } from '#/components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { m } from '#/paraglide/messages'

const scopeStyle =
  'data-[state=on]:bg-foreground data-[state=on]:text-background max-sm:h-9'
const optionStyle =
  'aria-pressed:text-foreground aria-pressed:ring-1 aria-pressed:ring-border max-sm:h-9 max-sm:px-1.5'

// Clicking a filter keeps the search field focused. With keyboard focus
// on a filter, Enter and arrow keys belong to it instead of the result list.
const filterEvents = {
  onMouseDown: (event: MouseEvent) => event.preventDefault(),
  onKeyDown: (event: KeyboardEvent) => {
    if (
      ['Enter', ' ', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)
    )
      event.stopPropagation()
  },
}

/** The input comes first in the tab order so opening search always focuses it. */
export function SearchFilters({
  scope,
  onScopeChange,
  matchCase,
  onMatchCaseChange,
  wholeWord,
  onWholeWordChange,
}: {
  scope: SearchScope
  onScopeChange?: (scope: SearchScope) => void
  matchCase: boolean
  onMatchCaseChange?: (enabled: boolean) => void
  wholeWord: boolean
  onWholeWordChange?: (enabled: boolean) => void
}) {
  return (
    <div className="order-first flex flex-wrap items-center justify-between gap-1 px-2 pt-2 text-muted-foreground">
      <ToggleGroup
        {...filterEvents}
        type="single"
        size="sm"
        spacing={0}
        variant="outline"
        aria-label={m.find_scope()}
        value={scope}
        onValueChange={(value) => {
          if (value === 'all' || value === 'tabs') onScopeChange?.(value)
        }}
      >
        <ToggleGroupItem value="all" className={scopeStyle}>
          {m.find_all()}
        </ToggleGroupItem>
        <ToggleGroupItem value="tabs" className={scopeStyle}>
          {m.palette_files()}
        </ToggleGroupItem>
      </ToggleGroup>
      <div className="flex items-center gap-1">
        <Toggle
          {...filterEvents}
          size="sm"
          pressed={wholeWord}
          onPressedChange={onWholeWordChange}
          className={optionStyle}
        >
          {m.find_word()}
        </Toggle>
        <Toggle
          {...filterEvents}
          size="sm"
          className={optionStyle}
          pressed={matchCase}
          onPressedChange={onMatchCaseChange}
          aria-label={m.find_match_case()}
          title={m.find_match_case()}
        >
          <IconLetterCase />
        </Toggle>
      </div>
    </div>
  )
}
