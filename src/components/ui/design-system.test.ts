import { describe, expect, it } from 'vitest'

// The rules under "Design" in the README that a class name can break. Pictures
// of older releases keep the look they had.

const sources = import.meta.glob<string>(
  [
    '/src/{components,routes}/**/*.{ts,tsx}',
    '!**/*.test.*',
    '!/src/components/{changelog,showcase}/**',
  ],
  { query: '?raw', import: 'default', eager: true },
)

/** The files that match, except those the rule leaves out. */
const breaking = (pattern: RegExp, except: Array<string> = []) =>
  Object.entries(sources)
    .filter(([path]) => !except.some((name) => path.endsWith(name)))
    .flatMap(([path, source]) => {
      const found = pattern.exec(source)
      return found ? [`${path}: ${found[0]}`] : []
    })

const rules: Array<{
  use: string
  not: RegExp
  except?: Array<string>
}> = [
  {
    use: '`touch` to make a control finger-sized on phones',
    not: /max-md:(?:size|h|min-h)-1[01]\b/,
  },
  {
    use: '`md:min-h-*` next to `touch`, which a plain `min-h-*` cancels',
    not: /(?<![:\w-])min-h-[1-9][^'"`]*\btouch\b|\btouch\b[^'"`]*(?<![:\w-])min-h-[1-9]/,
  },
  {
    use: '`md:min-h-0` to make a menu item small, as a plain `min-h-0` loses',
    not: /(?<![:\w-])min-h-0\b[^'"`]*\[--touch:/,
  },
  {
    use: '`h-tabs`, `h-bar` or `h-status` for the rows of the frame',
    not: /\bh-12\b[^'"`]*\bmd:h-(?:8|9|10)\b|\bh-(?:8|9|10)\b[^'"`]*\bmax-md:h-12\b/,
  },
  {
    use: '`line-b` for a line an active tab can cover',
    not: /shadow-\[inset_0_-1px/,
  },
  {
    use: 'the radius scale: xs, sm, md, lg, xl or full',
    // Tag chips round to 3px, like the ones drawn in the text.
    not: /\brounded-(?:\[(?!inherit|3px)|[234]xl)/,
  },
  {
    use: '`elevated` for what floats and `raised` for the picked part of a switch',
    not: /(?<![\w-])shadow-(?:2xs|xs|sm|md|lg|xl|2xl)\b/,
    // A label is a sheet of paper; the sidebar variant isn't used.
    except: ['zpl/label-figure.tsx', 'ui/sidebar.tsx'],
  },
  {
    use: 'a 2px focus ring, or a border and 1px',
    not: /focus(?:-visible)?:ring-(?:\[|[3-9]\b|ring\/(?!50\b))/,
  },
  {
    use: 'the text sizes: 11, 12, 13 or 14px, and the headings',
    not: /\btext-\[(?!1[13]px\])[\d.]+(?:px|r?em)\]/,
  },
  {
    use: 'sentence case for headings',
    not: /(?<![\w-])uppercase(?![\w-])/,
    // A text transform's own name.
    except: ['editor/transforms.ts'],
  },
  {
    use: 'the icon each action already has, listed in the README',
    not: /<Icon(?:Archive|Bookmark|ChevronsDown|ChevronsUp|Clipboard|UserCircle)\b/,
  },
  {
    use: '`variant="segmented"` to pick one of a few',
    not: /<ToggleGroup\s[^>]*variant="outline"/,
  },
]

describe('design system', () => {
  it('reads the interface', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(100)
  })

  it.each(rules)('uses $use', ({ not, except }) => {
    expect(breaking(not, except)).toEqual([])
  })

  it.each(['dropdown-menu', 'context-menu', 'select'])(
    'gives %s the look of every menu',
    (name) => {
      const source = sources[`/src/components/ui/${name}.tsx`]
      for (const part of ['menuClass', 'menuItemClass', 'menuSeparatorClass'])
        expect(source).toContain(`${part},`)
      expect(source).not.toMatch(/rounded-lg|bg-popover p-1/)
    },
  )
})
