import {
  IconLetterCase,
  IconLetterCaseLower,
  IconRegex,
} from '@tabler/icons-react'

import type { SearchTerms } from './file-search'
import { Toggle } from '#/components/ui/toggle'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'

type Options = Omit<SearchTerms, 'query'>

/** How to read the text in a search field, at the field's end. */
export function SearchOptions({
  matchCase,
  wholeWord,
  regexp,
  onChange,
}: Options & { onChange: (options: Partial<Options>) => void }) {
  return (
    <>
      <Option
        label={m.find_match_case()}
        pressed={matchCase}
        onPressedChange={(on) => onChange({ matchCase: on })}
      >
        <IconLetterCase />
      </Option>
      <Option
        label={m.find_word()}
        pressed={wholeWord}
        onPressedChange={(on) => onChange({ wholeWord: on })}
      >
        {/* A word between its two edges. */}
        <IconLetterCaseLower className="rounded-[2px] border-x border-current" />
      </Option>
      <Option
        label={m.search_regexp()}
        pressed={regexp}
        onPressedChange={(on) => onChange({ regexp: on })}
      >
        <IconRegex />
      </Option>
    </>
  )
}

function Option({
  label,
  className,
  ...props
}: Omit<React.ComponentProps<typeof Toggle>, 'aria-label' | 'title'> & {
  label: string
}) {
  return (
    <Toggle
      aria-label={label}
      title={label}
      // Clicking one leaves the cursor in the field.
      onMouseDown={(event) => event.preventDefault()}
      className={cn(
        'size-5.5 min-w-0 rounded-sm p-0 text-muted-foreground max-md:size-8 aria-pressed:bg-brand/15 aria-pressed:text-brand [&_svg:not([class*="size-"])]:size-3.5',
        className,
      )}
      {...props}
    />
  )
}
