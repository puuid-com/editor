import { IconLetterCase } from '@tabler/icons-react'

import { Toggle } from '#/components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { m } from '#/paraglide/messages'

const scopeStyle =
  'data-[state=on]:bg-foreground data-[state=on]:text-background'
const optionStyle =
  'aria-pressed:text-foreground aria-pressed:ring-1 aria-pressed:ring-border'

/** The filters the search had until 2.21, for the pictures of its releases. */
export function SearchFilters() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-1 px-2 pt-2 text-muted-foreground">
      <ToggleGroup
        type="single"
        size="sm"
        spacing={0}
        variant="outline"
        aria-label={m.find_scope()}
        value="tabs"
      >
        <ToggleGroupItem value="all" className={scopeStyle}>
          {m.find_all()}
        </ToggleGroupItem>
        <ToggleGroupItem value="tabs" className={scopeStyle}>
          {m.palette_files()}
        </ToggleGroupItem>
      </ToggleGroup>
      <div className="flex items-center gap-1">
        <Toggle size="sm" pressed className={optionStyle}>
          {m.find_word()}
        </Toggle>
        <Toggle
          size="sm"
          pressed={false}
          className={optionStyle}
          aria-label={m.find_match_case()}
        >
          <IconLetterCase />
        </Toggle>
      </div>
    </div>
  )
}
