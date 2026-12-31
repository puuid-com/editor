import {
  IconLock,
  IconBinaryTree2,
  IconBolt,
  IconCircleCheck,
  IconClipboard,
  IconCode,
  IconLayoutRows,
  IconAdjustmentsHorizontal,
  IconTypography,
  IconMoon,
  IconArchive,
  IconSettings,
  IconAlertTriangle,
  IconAlignCenter,
  IconAlignLeft,
  IconAlignRight,
  IconBarcode,
  IconBraces,
  IconBrandNpm,
  IconBrowser,
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconChevronUp,
  IconColumnsOff,
  IconCopy,
  IconCursorText,
  IconDatabase,
  IconDeviceDesktopDown,
  IconDots,
  IconDownload,
  IconEyeEdit,
  IconFileCode,
  IconFileDots,
  IconFileExport,
  IconFilePlus,
  IconKeyboard,
  IconFileText,
  IconFlag,
  IconFold,
  IconFolder,
  IconFolderOpen,
  IconFolderPlus,
  IconFolderRoot,
  IconFolderUp,
  IconGitCompare,
  IconGripVertical,
  IconInfoCircle,
  IconLayoutBottombar,
  IconLetterCase,
  IconLink,
  IconJson,
  IconLayoutColumns,
  IconLayoutSidebar,
  IconLayoutSidebarRight,
  IconMarkdown,
  IconNotebook,
  IconPhoto,
  IconPin,
  IconPlus,
  IconPointer,
  IconRegex,
  IconReplace,
  IconSchema,
  IconSearch,
  IconTagMinus,
  IconSelector,
  IconShare,
  IconShare2,
  IconTag,
  IconTextWrap,
  IconTransform,
  IconUpload,
  IconUserCircle,
  IconVariable,
  IconWand,
  IconX,
} from '@tabler/icons-react'
import { Fragment } from 'react'
import type { CSSProperties, ComponentType, ReactNode } from 'react'

import {
  Bar,
  BeforeAfter,
  Chip,
  Code,
  DiffLines,
  Figure,
  NewTab,
  PillTab,
  PillTabs,
  SheetTab,
  SheetTabs,
  Shot,
  StatusBar,
  Syn,
  Tab,
  Tabs,
} from './kit'
import { SearchFilters } from './SearchFilters'
import { sql } from './sql'
import { Logo } from '#/components/Logo'
import { colorLabel } from '#/components/highlights/color-label'
import { codeColorStyle } from '#/components/markdown/code-colors'
import { CodeColorPicker } from '#/components/markdown/CodeColorPicker'
import { site } from '#/site'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Kbd } from '#/components/ui/kbd'
import { Switch } from '#/components/ui/switch'
import { CODE_FONT_PROPERTY, codeFonts, codeSizes } from '#/lib/code-font'
import { LANGUAGE_EXTENSIONS } from '#/lib/languages'
import { HIGHLIGHT_PRESETS, highlightCss } from '#/lib/store/colors'
import type { HighlightPreset } from '#/lib/store/colors'
import {
  desktopShortcuts,
  shortcutKeys,
  shortcutLabel,
  shortcuts,
} from '#/lib/shortcuts'
import type { Shortcut } from '#/lib/shortcuts'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'

// One picture per release, keyed by its version in CHANGELOG.md. Releases
// that only touched tooling or docs have none.

const BLUE = 'var(--hl-blue)'
const PURPLE = 'var(--hl-purple)'
const TEAL = 'var(--hl-teal)'
const AMBER = 'var(--hl-amber)'
const GREEN = 'var(--hl-green)'
const ink = (color: string) => `oklch(from ${color} var(--hl-ink-l) c h)`

const QUERY = `-- open orders
SELECT o.id
\t, upper(u.name)
FROM orders AS o
JOIN users AS u ON u.id = o.uid
WHERE o.status = 'open'
\tAND o.total > 100`

const ORDER = [
  '<order id="4821">',
  '  <customer>Maya Chen</customer>',
  '  <status>shipped</status>',
  '  <total currency="CAD">128.00</total>',
  '</order>',
]

function SqlColours() {
  return (
    <BeforeAfter
      before={
        <div className="syntax-greyscale">
          <Code lines={sql(QUERY, 'grey')} />
        </div>
      }
      after={<Code lines={sql(QUERY, 'roles')} />}
    />
  )
}

function SqlFormat() {
  const oneLine = QUERY.split('\n').slice(1).join(' ').replace(/\t/g, '')
  return (
    <BeforeAfter
      before={
        <>
          <Tabs>
            <Tab name="query.sql" active />
          </Tabs>
          <Code lines={[oneLine.toLowerCase()]} format={(l) => l} wrap />
        </>
      }
      after={
        <>
          <Tabs>
            <Tab name="query.sql" active />
          </Tabs>
          <Code lines={sql(QUERY.split('\n').slice(1).join('\n'), 'grey')} />
        </>
      }
    />
  )
}

const TABLE = `CREATE TABLE pets (
\tid INTEGER PRIMARY KEY,
\tname TEXT NOT NULL
);

INSERT INTO pets (id, name) VALUES
(1, 'Milo'),
(2, 'Luna');`

const TABLE_BEFORE = `CREATE TABLE pets (id INTEGER PRIMARY KEY, name TEXT NOT NULL);

INSERT INTO pets (id, name)
VALUES (1, 'Milo')
\t, (2, 'Luna');`

const ORDER_IDS = [1042, 1043, 1057, 1101, 1102, 1130, 1131].map(
  (id) => `'A-${id}'`,
)

/** A DELETE over a list of orders, laid out by Format before and after 2.32.0. */
const deleteOrders = (list: string) =>
  `DELETE FROM orders\nWHERE id IN (${list})\n\tAND status = 'void';`

/** The five feature tiles, as a ruled grid of their titles. */
function MiniBento({ className }: { className?: string }) {
  const tiles = [
    m.showcase_sync_title(),
    m.showcase_local_value(),
    m.showcase_compare_title(),
    m.showcase_highlights_title(),
    m.showcase_share_title(),
  ]
  return (
    <div
      className={cn(
        'grid grid-cols-3 gap-px border bg-border text-[10px] leading-4',
        className,
      )}
    >
      {tiles.map((title, i) => (
        <div
          key={title}
          className={cn('grid content-start gap-2 bg-background p-2 pb-3', {
            'col-span-2': i === 0,
          })}
        >
          <span className="font-medium">{title}</span>
          <Bar className="w-3/5" />
        </div>
      ))}
    </div>
  )
}

function AboutPage({ grid }: { grid?: boolean }) {
  return (
    <div className="grid gap-3 p-4">
      <span className="text-sm font-semibold">{m.about_title()}</span>
      <div className="grid gap-1.5">
        <Bar className="w-11/12" />
        <Bar className="w-3/4" />
      </div>
      {grid && <MiniBento />}
      <div className="grid grid-cols-[4rem_1fr] gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
        <span>{m.about_version()}</span>
        <span className="font-mono text-foreground">0.160.0</span>
        <span>{m.about_storage()}</span>
        <span className="text-foreground">{m.about_storage_value()}</span>
      </div>
    </div>
  )
}

function AboutGrid() {
  return <BeforeAfter before={<AboutPage />} after={<AboutPage grid />} />
}

function Showcase() {
  return (
    <Shot className="p-4">
      <MiniBento className="text-xs leading-5 [&>div]:min-h-16" />
    </Shot>
  )
}

function MenuItem({
  children,
  checked,
  disabled,
  sub,
}: {
  children: ReactNode
  checked?: boolean
  disabled?: boolean
  sub?: boolean
}) {
  return (
    <div
      className={cn(
        'flex h-7 items-center gap-2 px-2',
        disabled && 'opacity-50',
        sub && 'bg-muted',
      )}
    >
      <span className="w-3.5">
        {checked && <IconCheck className="size-3.5" />}
      </span>
      <span className="flex-1">{children}</span>
      {sub && <IconChevronRight className="size-3.5 text-muted-foreground" />}
    </div>
  )
}

function ChangeType() {
  return (
    <Shot>
      <Tabs>
        <Tab name="orders.xml" active />
        <Tab name="rates.json" />
      </Tabs>
      <div className="relative h-36">
        <Code lines={ORDER} className="opacity-40" />
        <div className="absolute top-1 left-6 flex items-start">
          <div className="w-44 border bg-popover py-1 shadow-md">
            <MenuItem>{m.file_rename()}</MenuItem>
            <MenuItem sub>{m.file_change_type()}</MenuItem>
            <MenuItem>{m.tabs_close()}</MenuItem>
          </div>
          <div className="mt-8 -ml-1 w-36 border bg-popover py-1 shadow-md">
            <MenuItem checked>{m.paste_type_xml()}</MenuItem>
            <MenuItem disabled>{m.paste_type_json()}</MenuItem>
            <MenuItem>{m.paste_type_flat()}</MenuItem>
          </div>
        </div>
      </div>
    </Shot>
  )
}

function ChangeTypeEmpty() {
  return (
    <Shot>
      <Tabs>
        <Tab name="untitled" active />
      </Tabs>
      <div className="relative h-32">
        <div className="absolute top-1 left-6 flex items-start">
          <div className="w-44 border bg-popover py-1 shadow-md">
            <MenuItem>{m.file_rename()}</MenuItem>
            <MenuItem sub>{m.file_change_type()}</MenuItem>
            <MenuItem>{m.tabs_close()}</MenuItem>
          </div>
          <div className="mt-8 -ml-1 w-36 border bg-popover py-1 shadow-md">
            <MenuItem>{m.paste_type_xml()}</MenuItem>
            <MenuItem checked>{m.paste_type_json()}</MenuItem>
            <MenuItem>{m.paste_type_flat()}</MenuItem>
            <MenuItem>{m.paste_type_sql()}</MenuItem>
          </div>
        </div>
      </div>
    </Shot>
  )
}

const TEMPLATE = ['<?xml version="1.0" encoding="UTF-8"?>', '<root>', '</root>']

function PasteTemplate() {
  return (
    <BeforeAfter
      before={
        <Code
          lines={[
            TEMPLATE[0],
            TEMPLATE[1],
            ...ORDER.slice(0, 2),
            '  …',
            TEMPLATE[2],
          ]}
          marks={{ 2: 'add', 3: 'add', 4: 'add' }}
        />
      }
      after={
        <Code
          lines={[...ORDER.slice(0, 2), '  …']}
          marks={{ 0: 'add', 1: 'add', 2: 'add' }}
        />
      }
    />
  )
}

function Option({
  children,
  selected,
  badge,
}: {
  children: ReactNode
  selected?: boolean
  badge?: string
}) {
  return (
    <div
      className={cn(
        'flex h-7 items-center gap-2 border px-2',
        selected ? 'border-foreground' : 'text-muted-foreground',
      )}
    >
      <span
        className={cn(
          'size-3 rounded-full border',
          selected && 'border-4 border-foreground',
        )}
      />
      <span className="flex-1">{children}</span>
      {badge && (
        <Badge variant="secondary" className="h-4 px-1 text-[10px]">
          {badge}
        </Badge>
      )}
    </div>
  )
}

function PasteDialog() {
  return (
    <Shot className="bg-muted/40 p-6">
      <div className="mx-auto grid max-w-xs gap-3 border bg-background p-4 shadow-md">
        <div className="grid gap-1">
          <span className="text-sm font-semibold">{m.paste_title()}</span>
          <span className="text-muted-foreground">
            {m.paste_description({ name: m.file_untitled() })}
          </span>
        </div>
        <div className="grid gap-1.5">
          <span className="font-medium">{m.paste_type()}</span>
          <Option selected badge={m.paste_detected()}>
            {m.paste_type_xml()}
          </Option>
          <Option>{m.paste_type_json()}</Option>
        </div>
        <div className="grid gap-1.5">
          <span className="font-medium">{m.paste_profile()}</span>
          <Option selected badge={m.paste_best_match()}>
            {m.profile_default_name()}
          </Option>
        </div>
        <Button size="sm" className="justify-self-end">
          {m.paste_open({ type: m.paste_type_xml() })}
          <Kbd className="bg-primary-foreground/15 text-primary-foreground">
            ↵
          </Kbd>
        </Button>
      </div>
    </Shot>
  )
}

const PASTED_JSON = ['{', '  "order": 4821,', '  "currency": "CAD"', '}']

/** The status bar's type picker: Auto, then each type's extension. */
const DRAFT_TYPES = [
  m.draft_type_auto(),
  ...(['xml', 'json', 'sql', 'zpl', 'md', 'txt'] as const).map((language) =>
    LANGUAGE_EXTENSIONS[language][0].slice(1).toUpperCase(),
  ),
]

function DraftEditor() {
  return (
    <BeforeAfter
      className="flex h-52 flex-col"
      before={
        <div className="grid flex-1 content-center justify-items-center gap-3 px-3 text-center">
          <div className="relative px-6 py-3">
            <div className="welcome-grid absolute inset-0" />
            <Code
              className="relative border bg-background pr-3 text-left shadow-xs"
              lines={[
                '<invoice id="2041">',
                '  <total>128.00</total>',
                '</invoice>',
              ]}
            />
          </div>
          <span className="text-sm font-semibold tracking-tight">
            {m.welcome_title()}
          </span>
          <div className="flex flex-wrap justify-center gap-1">
            <Button size="xs">
              <IconFilePlus />
              {m.file_new()}
            </Button>
            <Button size="xs" variant="outline">
              {m.file_new_zpl()}
            </Button>
            <Button size="xs" variant="outline">
              <IconJson />
              {m.file_new_json()}
            </Button>
            <Button size="xs" variant="outline">
              <IconFolderOpen />
              {m.file_open_disk()}
            </Button>
          </div>
        </div>
      }
      after={
        <>
          <SheetTabs>
            <div className="flex h-full items-center rounded-t-md border border-b-0 border-border bg-background px-2">
              {m.file_untitled()}
            </div>
          </SheetTabs>
          <Code
            wrap
            className="flex-1"
            marks={{ 0: 'active' }}
            lines={[
              <span key="draft" className="text-muted-foreground">
                {m.draft_placeholder()}
                <br />
                <span className="opacity-60">
                  {m.draft_hint({ shortcut: shortcutLabel(shortcuts.palette) })}
                </span>
              </span>,
            ]}
          />
          <StatusBar>
            <span className="flex shrink-0 border font-mono text-[10px]">
              {DRAFT_TYPES.map((type, i) => (
                <span
                  key={type}
                  className={cn(
                    'border-l px-1 first:border-l-0',
                    i === 0 && 'bg-foreground text-background',
                  )}
                >
                  {type}
                </span>
              ))}
            </span>
            <span className="ml-1.5 flex min-w-0 items-center gap-1 text-foreground">
              <IconFolderOpen className="size-3.5 shrink-0" />
              <span className="truncate">{m.file_open_disk()}</span>
            </span>
          </StatusBar>
        </>
      }
    />
  )
}

function PasteBar() {
  const xml = m.paste_type_xml()
  const json = m.paste_type_json()
  return (
    <BeforeAfter
      className="flex flex-col"
      before={
        <>
          <Tabs>
            <Tab name="orders.xml" active />
          </Tabs>
          <div className="relative h-32">
            <Code lines={PASTED_JSON} className="opacity-30" />
            <div className="absolute inset-x-4 top-3 grid gap-1.5 border bg-popover p-2 shadow-md">
              <span className="font-semibold">{m.paste_title()}</span>
              <Option selected badge={m.paste_detected()}>
                {json}
              </Option>
              <Option>{xml}</Option>
            </div>
          </div>
        </>
      }
      after={
        <>
          <Tabs>
            <Tab name="orders.xml" active />
          </Tabs>
          <div className="flex flex-wrap items-center gap-1.5 border-b bg-muted px-2 py-1">
            <span className="min-w-0 flex-1">
              {m.paste_mismatch({ detected: json, current: xml })}
            </span>
            <Button size="xs" variant="ghost" className="text-muted-foreground">
              {m.paste_keep({ type: xml })}
            </Button>
            <Button size="xs">{m.paste_switch({ type: json })}</Button>
          </div>
          <div className="h-[6.5rem]">
            <Code lines={PASTED_JSON} />
          </div>
        </>
      }
    />
  )
}

function EmptyFile() {
  return (
    <BeforeAfter
      className="flex flex-col"
      before={
        <>
          <Tabs>
            <Tab name={m.file_untitled_json()} active />
          </Tabs>
          <Code
            lines={['{', '  ', '}']}
            format={(line) => <Syn k="punct">{line}</Syn>}
          />
        </>
      }
      after={
        <>
          <Tabs>
            <Tab name={m.file_untitled()} active />
          </Tabs>
          <div className="flex flex-1 items-center justify-center p-6 text-muted-foreground">
            <IconFileDots className="mr-2 size-4" />
            {m.editor_placeholder()}
          </div>
        </>
      }
    />
  )
}

const FLAT = [
  'SH|4821|2026-10-30|CAD',
  'PC|1|A-102|2.40',
  'PC|2|B-317|0.80',
  'PC|3|C-040|1.15',
]

function flat(line: string) {
  let at = 0
  return line.split('|').map((field, i) => {
    const from = at
    at += field.length + 1
    return (
      <span key={from}>
        {i > 0 && <Syn k="punct">|</Syn>}
        <Syn k={i === 0 ? 'tag' : 'value'}>{field}</Syn>
      </span>
    )
  })
}

const CSV = [
  'sku;name;price',
  'A-102;Bolt;2,40',
  'B-317;Washer;0,80',
  'C-040;Nut;1,15',
]
const CSV_INKS = ['keyword', 'string', 'table']

function csvLine(line: string) {
  return line.split(';').map((field, i) => (
    <span key={CSV_INKS[i]}>
      {i > 0 && <Syn k="punct">;</Syn>}
      <span style={{ color: `var(--sql-${CSV_INKS[i]})` }}>{field}</span>
    </span>
  ))
}

function CsvFiles() {
  const [header, ...rows] = CSV.map((line) => line.split(';'))
  return (
    <Shot className="grid sm:grid-cols-[1fr_1fr]">
      <Code lines={CSV} format={csvLine} marks={{ 2: 'active' }} />
      <div className="flex flex-col border-t bg-muted/20 sm:border-t-0 sm:border-l">
        <table className="w-full font-mono text-[11px]">
          <thead>
            <tr className="border-b">
              {[m.flat_line(), ...header].map((name, c) => (
                <th
                  key={name}
                  className={cn(
                    'border-r px-3 py-1 text-left font-medium',
                    c === 0 && 'font-sans text-muted-foreground',
                  )}
                >
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([sku, name, price], r) => (
              <tr key={sku} className={cn('border-b', r === 1 && 'bg-muted')}>
                <td className="border-r px-3 py-1 text-muted-foreground">
                  {r + 2}
                </td>
                <td className="border-r px-3 py-1">{sku}</td>
                <td
                  className={cn(
                    'border-r px-3 py-1',
                    r === 1 && 'outline outline-foreground -outline-offset-1',
                  )}
                >
                  {name}
                </td>
                <td className="border-r px-3 py-1">{price}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-auto border-t px-3 py-1 font-mono text-[11px] text-muted-foreground">
          {m.csv_summary({
            rows: rows.length,
            columns: header.length,
            delimiter: m.csv_semicolon(),
          })}
        </p>
      </div>
    </Shot>
  )
}

function FlatFiles() {
  return (
    <Shot className="grid sm:grid-cols-[1fr_1fr]">
      <Code lines={FLAT} format={flat} marks={{ 2: 'active' }} />
      <FlatRecordsPanel className="border-t sm:border-t-0 sm:border-l" />
    </Shot>
  )
}

function FlatRecordsPanel({
  className,
  pins,
  ruled,
}: {
  className?: string
  pins?: boolean
  ruled?: boolean
}) {
  const cellRule = ruled && 'border-r'
  const rows = FLAT.slice(1).map((line) => line.split('|').slice(1))
  return (
    <div className={cn('bg-muted/20', className)}>
      {pins && (
        <div className="flex h-8 items-center border-b px-3 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
          {m.pins_title()}
        </div>
      )}
      <div>
        <div className="flex h-8 items-center gap-3 border-b px-3 text-muted-foreground">
          <span>SH</span>
          <span className="flex h-full items-center border-b border-foreground text-foreground">
            PC
          </span>
        </div>
        <table className="w-full font-mono text-[11px]">
          <thead className="text-muted-foreground">
            <tr className="border-b">
              {['#', '1', '2', '3'].map((h) => (
                <th
                  key={h}
                  className={cn('px-3 py-1 text-left font-normal', cellRule)}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, r) => (
              <tr key={r} className={cn('border-b', r === 1 && 'bg-muted')}>
                <td className={cn('px-3 py-1 text-muted-foreground', cellRule)}>
                  {r + 2}
                </td>
                {cells.map((cell, c) => (
                  <td
                    key={c}
                    className={cn(
                      'px-3 py-1',
                      cellRule,
                      r === 1 &&
                        c === 1 &&
                        'outline outline-foreground -outline-offset-1',
                    )}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function FlatRecordsRuled() {
  return (
    <BeforeAfter
      before={<FlatRecordsPanel />}
      after={<FlatRecordsPanel ruled />}
    />
  )
}

function FlatRecordsBelow() {
  return (
    <BeforeAfter
      before={
        <div className="grid grid-cols-[1fr_1fr]">
          <Code lines={FLAT} format={flat} marks={{ 2: 'active' }} />
          <FlatRecordsPanel className="border-l" pins />
        </div>
      }
      after={
        <>
          <Code lines={FLAT} format={flat} marks={{ 2: 'active' }} />
          <FlatRecordsPanel className="border-t" />
        </>
      }
    />
  )
}

function TabKey({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 border-b px-3 py-2 text-muted-foreground">
      <Kbd>Tab</Kbd>
      <IconChevronRight className="size-3.5" />
      {children}
    </div>
  )
}

function TabCompletion() {
  return (
    <BeforeAfter
      before={
        <>
          <TabKey>⇥</TabKey>
          <Code
            lines={[
              '<order>',
              <span key="0">
                {'  <to>    '}
                <Syn k="value">{'<<us'}</Syn>
              </span>,
              '</order>',
            ]}
          />
        </>
      }
      after={
        <>
          <TabKey>{'<<user>>'}</TabKey>
          <Code lines={['<order>', '  <to><<user>></to>', '</order>']} />
        </>
      }
    />
  )
}

function AbsentHighlights() {
  return (
    <BeforeAfter
      before={
        <StatusBar className="border-t-0">
          <Chip name="order" color={BLUE} count={1} />
          <Chip name="sku" color={PURPLE} count={3} />
          <Chip name="carrier" color={TEAL} count={0} dim />
          <Chip name="tracking" color={AMBER} count={0} dim />
        </StatusBar>
      }
      after={
        <StatusBar className="border-t-0">
          <Chip name="order" color={BLUE} count={1} />
          <Chip name="sku" color={PURPLE} count={3} />
          <span className="px-1.5 underline decoration-dotted underline-offset-2">
            {m.highlights_absent({ count: 2 })}
          </span>
        </StatusBar>
      }
    />
  )
}

function Tooltip({ children }: { children: ReactNode }) {
  return (
    <div className="absolute bottom-full left-1/2 mb-1.5 flex -translate-x-1/2 items-center gap-1.5 bg-foreground px-2 py-1 text-[11px] whitespace-nowrap text-background">
      {children}
    </div>
  )
}

function Toolbar({ tooltip }: { tooltip: ReactNode }) {
  return (
    <div className="flex h-24 items-end justify-center gap-1 pb-3">
      <Button size="xs" variant="ghost">
        <IconLayoutSidebarRight />
      </Button>
      <div className="relative">
        <Tooltip>{tooltip}</Tooltip>
        <Button size="xs" variant="outline">
          <IconWand />
          {m.action_format()}
        </Button>
      </div>
      <Button size="xs" variant="ghost">
        <IconShare />
        {m.share_button()}
      </Button>
    </div>
  )
}

function Tooltips() {
  return (
    <BeforeAfter
      before={<Toolbar tooltip={m.action_format()} />}
      after={
        <Toolbar
          tooltip={
            <Kbd className="h-4 bg-background/20 text-background">
              {shortcutLabel(shortcuts.format)}
            </Kbd>
          }
        />
      }
    />
  )
}

function TabAlignment({ fixed }: { fixed?: boolean }) {
  return (
    <div className="relative">
      <span className="absolute inset-x-0 top-[calc(50%+2px)] border-t border-dashed border-(--hl-red)/60" />
      <div className="flex h-12 items-end gap-px bg-muted/60 px-3 pt-2 text-sm">
        <Tab name="orders.xml" active />
        <NewTab className={cn('size-8', !fixed && 'translate-y-[5px]')} />
      </div>
    </div>
  )
}

function Alignment() {
  return (
    <BeforeAfter before={<TabAlignment />} after={<TabAlignment fixed />} />
  )
}

function WelcomeButtons({ equal }: { equal?: boolean }) {
  return (
    <div className="flex flex-wrap justify-center gap-1.5">
      <Button size="xs" variant={equal ? 'outline' : 'default'}>
        <IconFilePlus />
        {m.file_new()}
      </Button>
      <Button size="xs" variant="outline">
        <IconJson />
        {m.file_new_json()}
      </Button>
      <Button size="xs" variant="outline">
        <IconFolderOpen />
        {m.file_open_disk()}
      </Button>
    </div>
  )
}

function Welcome({ children }: { children: ReactNode }) {
  return (
    <Shot>
      <div className="grid justify-items-center gap-4 px-4 py-8 text-center">
        {children}
      </div>
    </Shot>
  )
}

function WelcomeSnippet() {
  return (
    <Welcome>
      <div className="relative px-8 py-5">
        <div className="welcome-grid absolute inset-0" />
        <Code
          className="relative border bg-background pr-4 text-left shadow-xs"
          lines={[
            '<invoice id="2041">',
            '  <customer><<name>></customer>',
            '  <total currency="CAD">128.00</total>',
            '</invoice>',
          ]}
        />
      </div>
      <div className="grid gap-1">
        <span className="text-base font-semibold tracking-tight">
          {m.welcome_title()}
        </span>
        <span className="max-w-sm text-muted-foreground">
          {m.welcome_body()}
        </span>
      </div>
      <WelcomeButtons />
    </Welcome>
  )
}

function WelcomeRestored() {
  return (
    <Welcome>
      <div className="grid gap-1">
        <span className="text-base font-semibold tracking-tight">
          {m.welcome_title()}
        </span>
        <span className="max-w-sm text-muted-foreground">
          {m.welcome_body()}
        </span>
      </div>
      <WelcomeButtons equal />
      <span className="text-[11px] text-muted-foreground">
        {m.welcome_hint_prefix()} <Kbd>{shortcutLabel(shortcuts.palette)}</Kbd>{' '}
        {m.welcome_hint_suffix()}
      </span>
    </Welcome>
  )
}

function WelcomeSimple() {
  return (
    <Welcome>
      <div className="flex size-12 items-center justify-center border bg-muted/40">
        <IconBraces className="size-5 text-muted-foreground" />
      </div>
      <span className="text-base font-semibold tracking-tight">
        {m.welcome_title()}
      </span>
      <Button size="sm">
        <IconFolderOpen />
        {m.file_open_disk()}
      </Button>
      <div className="flex gap-3 text-muted-foreground">
        <span>{m.file_new()}</span>
        <span>{m.file_new_json()}</span>
      </div>
    </Welcome>
  )
}

function Release({
  version,
  date,
  bullets = 2,
}: {
  version: string
  date: string
  bullets?: number
}) {
  return (
    <div className="grid grid-cols-[5rem_1fr] gap-3 border-t px-3 py-2.5 first:border-t-0">
      <div className="grid content-start gap-0.5">
        <span className="font-mono font-semibold">v{version}</span>
        <span className="text-[10px] text-muted-foreground">{date}</span>
      </div>
      <div className="grid content-start gap-1.5 pt-1">
        {Array.from({ length: bullets }, (_, i) => (
          <Bar key={i} className={i % 2 ? 'w-2/3' : 'w-11/12'} />
        ))}
      </div>
    </div>
  )
}

function EarlierReleases() {
  return (
    <BeforeAfter
      before={
        <>
          <Release version="0.150.0" date="Oct 28" />
          <Release version="0.147.0" date="Oct 28" bullets={1} />
          <div className="flex items-center gap-2 border-t px-3 py-2.5 font-mono text-[10px] text-muted-foreground">
            <IconChevronRight className="size-3.5" />
            9a2b2ed · be49086 · 5714cde · … · c448ae4
          </div>
        </>
      }
      after={
        <>
          <Release version="0.147.0" date="Oct 28" bullets={1} />
          <Release version="0.146.0" date="Oct 28" bullets={1} />
          <Release version="0.127.0" date="Oct 27" bullets={1} />
          <Release version="0.98.0" date="Oct 26" bullets={1} />
        </>
      }
    />
  )
}

function ChangelogRows() {
  return (
    <Shot>
      <Release version="0.150.0" date="Oct 28" bullets={3} />
      <Release version="0.149.0" date="Oct 28" />
      <Release version="0.148.0" date="Oct 28" bullets={1} />
    </Shot>
  )
}

function ReleasePictures() {
  const thumb = (tone: string) => (
    <div className="grid gap-1 border p-1.5">
      <Bar className="w-3/4" />
      <span
        className="block h-1.5 w-1/2"
        style={{ backgroundColor: ink(tone) }}
      />
      <Bar className="w-2/3" />
    </div>
  )
  return (
    <BeforeAfter
      before={<Release version="0.162.0" date="Nov 1" />}
      after={
        <>
          <Release version="0.162.0" date="Nov 1" />
          <div className="grid grid-cols-2 gap-2 pr-3 pb-3 pl-[6.5rem]">
            {thumb('var(--hl-gray)')}
            {thumb(BLUE)}
          </div>
        </>
      }
    />
  )
}

function FoldedNotes() {
  return (
    <BeforeAfter
      before={<Release version="0.84.0" date="Oct 25" bullets={9} />}
      after={
        <>
          <Release version="0.84.0" date="Oct 25" bullets={3} />
          <div className="pb-3 pl-[6.5rem]">
            <Button size="xs" variant="outline">
              {m.changelog_show_all({ count: 43 })}
              <IconChevronDown />
            </Button>
          </div>
        </>
      }
    />
  )
}

function AutoProfile() {
  const strip = (color?: string) => (
    <Tabs>
      <Tab name="rates.json" />
      <Tab name="shipment.xml" active color={color} />
    </Tabs>
  )
  const bar = (name: string, color?: string) => (
    <StatusBar>
      <IconUserCircle className="size-3.5" />
      <span
        style={color ? ({ '--hl': color } as CSSProperties) : undefined}
        className={cn('px-1', color && 'hl-tag hl-ink')}
      >
        {name}
      </span>
    </StatusBar>
  )
  return (
    <BeforeAfter
      before={
        <>
          {strip()}
          <Code lines={['<shipment>', '  <carrier>UPS</carrier>']} />
          {bar(m.profile_default_name())}
        </>
      }
      after={
        <>
          {strip(TEAL)}
          <Code lines={['<shipment>', '  <carrier>UPS</carrier>']} />
          {bar('Shipping', TEAL)}
        </>
      }
    />
  )
}

function ChangelogLink() {
  return (
    <Shot className="grid sm:grid-cols-2">
      <div className="flex flex-col justify-end border-b sm:border-r sm:border-b-0">
        <Code lines={ORDER.slice(0, 3)} className="opacity-40" />
        <StatusBar>
          <IconUserCircle className="size-3.5" />
          <span>{m.profile_default_name()}</span>
          <div className="flex-1" />
          <span className="bg-muted px-1.5 font-mono text-foreground underline underline-offset-2">
            {m.app_version({ version: '0.148.0' })}
          </span>
        </StatusBar>
      </div>
      <div className="grid content-start">
        <span className="px-3 pt-3 pb-2 text-sm font-semibold">
          {m.changelog_title()}
        </span>
        <Release version="0.148.0" date="Oct 28" />
        <Release version="0.147.0" date="Oct 28" bullets={1} />
      </div>
    </Shot>
  )
}

function VersionInBar() {
  const bar = (version?: string) => (
    <StatusBar className="border-t-0">
      <span>{m.status_profile()}</span>
      <span className="text-foreground">{m.profile_default_name()}</span>
      <div className="flex-1" />
      {version && (
        <span className="px-1.5 font-mono tabular-nums">
          {m.app_version({ version })}
        </span>
      )}
      <span className="px-1.5 font-mono tabular-nums">3:12</span>
    </StatusBar>
  )
  return <BeforeAfter before={bar()} after={bar('0.147.0')} />
}

function LabelledSwitches() {
  const icons = [
    IconUserCircle,
    IconVariable,
    IconReplace,
    IconSelector,
    IconLock,
    IconAdjustmentsHorizontal,
  ]
  return (
    <BeforeAfter
      before={
        <StatusBar className="border-t-0">
          {icons.map((Icon) => (
            <span
              key={Icon.displayName}
              className="flex size-6 items-center justify-center"
            >
              <Icon className="size-3.5" />
            </span>
          ))}
        </StatusBar>
      }
      after={
        <StatusBar className="h-auto flex-wrap gap-x-3 gap-y-1.5 border-t-0 py-1.5">
          <span className="flex items-center gap-1 text-foreground">
            <IconUserCircle className="size-3.5 text-muted-foreground" />
            {m.profile_default_name()}
          </span>
          <span className="flex items-center gap-1.5">
            <Switch size="sm" checked />
            {'<<var>>'}
          </span>
          <span className="flex items-center gap-1">
            <IconReplace className="size-3.5" />
            {m.vars_resolve_short()}
          </span>
          <span className="flex items-center gap-1">
            <IconAdjustmentsHorizontal className="size-3.5" />
            {m.defaults_apply()}
          </span>
        </StatusBar>
      }
    />
  )
}

function BrowserTabs() {
  return (
    <BeforeAfter
      before={
        <div className="flex h-8 items-end gap-4 border-b px-3">
          <span className="flex h-full items-center border-b-2 border-foreground">
            orders.xml
          </span>
          <span className="flex h-full items-center text-muted-foreground">
            rates.json
          </span>
          <span className="flex h-full items-center text-muted-foreground">
            label.xml
          </span>
        </div>
      }
      after={
        <Tabs>
          <Tab name="orders.xml" active color={BLUE} />
          <Tab name="rates.json" color={GREEN} />
          <Tab name="label.xml" />
        </Tabs>
      }
    />
  )
}

// The syntax tokens are CSS variables, so the old colour palette is the
// same lines with those variables pointed at the highlight colours.
const colourful = {
  '--syntax-tag': ink(BLUE),
  '--syntax-attr': ink(AMBER),
  '--syntax-value': ink(GREEN),
} as CSSProperties

function GreyscaleSyntax() {
  return (
    <BeforeAfter
      before={
        <div style={colourful}>
          <Code lines={ORDER} />
        </div>
      }
      after={
        <div className="syntax-greyscale">
          <Code lines={ORDER} />
        </div>
      }
    />
  )
}

function SortOrder() {
  return (
    <BeforeAfter
      before={
        <Code
          lines={[
            '<order>',
            '  <total>128.00</total>',
            '  <status>shipped</status>',
            '  <id>4821</id>',
            '  <customer>Maya Chen</customer>',
            '</order>',
          ]}
        />
      }
      after={
        <Code
          lines={[
            '<order>',
            '  <id>4821</id>',
            '  <customer>Maya Chen</customer>',
            '  <status>shipped</status>',
            '  <total>128.00</total>',
            '</order>',
          ]}
          marks={{ 1: 'active', 2: 'active' }}
        />
      }
    />
  )
}

function CompareWrap() {
  const note =
    '  <note>Leave the parcel at the side door if nobody answers</note>'
  const sides = (wrap: boolean) => (
    <div className="grid grid-cols-2 divide-x">
      <Code
        lines={[ORDER[0], note, ORDER[4]]}
        marks={{ 1: 'remove' }}
        wrap={wrap}
      />
      <Code
        lines={[ORDER[0], note.replace('side', 'back'), ORDER[4]]}
        marks={{ 1: 'add' }}
        wrap={wrap}
      />
    </div>
  )
  return <BeforeAfter before={sides(false)} after={sides(true)} />
}

function CompareTabs() {
  const side = (status: string, mark: 'add' | 'remove') => (
    <Code
      lines={[
        ORDER[0],
        ORDER[1],
        `  <status>${status}</status>`,
        ORDER[3],
        ORDER[4],
      ]}
      marks={{ 2: mark }}
    />
  )
  return (
    <Shot>
      <div className="flex h-8 items-center gap-2 border-b px-3 text-muted-foreground">
        <span className="text-foreground">orders.xml</span>
        <span>↔</span>
        <span className="text-foreground">orders-v2.xml</span>
        <div className="flex-1" />
        <span>{m.compare_changes({ count: 1 })}</span>
      </div>
      <div className="grid grid-cols-2 divide-x">
        {side('pending', 'remove')}
        {side('shipped', 'add')}
      </div>
    </Shot>
  )
}

function FirstEditor() {
  const hl = { '--hl': BLUE } as CSSProperties
  const tree: Array<[number, string, boolean?]> = [
    [0, 'order'],
    [1, 'customer'],
    [1, 'status', true],
    [1, 'total'],
  ]
  return (
    <Shot className="grid grid-cols-[1fr_9rem]">
      <Code
        lines={[
          ORDER[0],
          ORDER[1],
          <span key="s">
            {'  '}
            <span style={hl} className="hl-tag hl-ink">
              {'<status>'}
            </span>
            <Syn k="value">shipped</Syn>
            <span style={hl} className="hl-tag hl-ink">
              {'</status>'}
            </span>
          </span>,
          ORDER[3],
          ORDER[4],
        ]}
        marks={{ 2: 'active' }}
      />
      <div className="border-l bg-muted/20 py-2 font-mono text-[11px] leading-5">
        <span className="block px-3 pb-1 font-sans text-[10px] text-muted-foreground uppercase">
          {m.panel_structure()}
        </span>
        {tree.map(([depth, name, active]) => (
          <div
            key={name}
            style={{ paddingLeft: `${0.75 + depth}rem` }}
            className={cn(active && 'bg-muted')}
          >
            {active ? (
              <span style={hl} className="hl-ink">
                {name}
              </span>
            ) : (
              name
            )}
          </div>
        ))}
      </div>
    </Shot>
  )
}

const PREFIXED: Array<[number, string, string?]> = [
  [0, 'inv:Invoice'],
  [1, 'inv:ID', '2041'],
  [1, 'inv:Status', 'paid'],
  [1, 'inv:Total', '128.00'],
]

function PrefixedTree({ pinned }: { pinned?: boolean }) {
  return (
    <div className="bg-muted/20 py-2 font-mono text-[11px] leading-5">
      <span className="block px-3 pb-1 font-sans text-[10px] text-muted-foreground uppercase">
        {m.panel_structure()}
      </span>
      {PREFIXED.map(([depth, name, value]) => (
        <div
          key={name}
          style={{ paddingLeft: `${0.75 + depth}rem` }}
          className="flex items-center gap-2 pr-3"
        >
          <span className="font-medium text-syntax-tag">{name}</span>
          {value && <span className="text-foreground/80">{value}</span>}
          {pinned && name === 'inv:ID' && (
            <IconPin className="ml-auto size-3 text-muted-foreground" />
          )}
        </div>
      ))}
    </div>
  )
}

function PrefixedPins() {
  return (
    <BeforeAfter before={<PrefixedTree />} after={<PrefixedTree pinned />} />
  )
}

function PinCopyName({ name }: { name?: boolean }) {
  const Icon = name ? IconTag : IconBraces
  return (
    <div className="flex items-center gap-2 bg-muted/20 px-3 py-3 font-mono text-[11px]">
      <span className="font-medium text-syntax-tag">SenderCode</span>
      <span className="flex h-6 min-w-0 flex-1 items-center gap-1 rounded-md border bg-background pr-1 pl-1.5">
        <span className="flex-1 truncate">ACME01</span>
        <IconCopy aria-hidden className="size-3 text-muted-foreground" />
        <span
          className={cn(
            'grid size-4 place-items-center rounded-sm text-muted-foreground',
            name && 'bg-muted text-foreground',
          )}
        >
          <Icon aria-hidden className="size-3" />
        </span>
      </span>
      {name && (
        <Badge variant="outline" className="font-sans">
          <IconCheck aria-hidden />
          {m.copied()}
        </Badge>
      )}
    </div>
  )
}

function PinCopyNames() {
  return <BeforeAfter before={<PinCopyName />} after={<PinCopyName name />} />
}

function PinTagChip({ inChip, start }: { inChip?: boolean; start?: boolean }) {
  const tagStyle = { '--hl': TEAL } as CSSProperties
  return (
    <div className="flex items-center gap-2 bg-muted/20 px-3 py-3 font-mono text-[11px]">
      <span className="hl-tag flex items-center font-medium" style={tagStyle}>
        {start && <IconTag aria-hidden className="hl-ink ml-1 size-3" />}
        <span className="hl-ink px-1">SenderCode</span>
        {inChip && !start && (
          <IconTag aria-hidden className="hl-ink mr-1 size-3" />
        )}
      </span>
      <span className="flex h-6 min-w-0 flex-1 items-center gap-1 rounded-md border bg-background pr-1 pl-1.5">
        <span className="flex-1 truncate">ACME01</span>
        <IconCopy aria-hidden className="size-3 text-muted-foreground" />
        {!inChip && (
          <IconTag aria-hidden className="size-3 text-muted-foreground" />
        )}
      </span>
    </div>
  )
}

function PinTagChips() {
  return <BeforeAfter before={<PinTagChip />} after={<PinTagChip inChip />} />
}

function PinTagChipStart() {
  return (
    <BeforeAfter
      before={<PinTagChip inChip />}
      after={<PinTagChip inChip start />}
    />
  )
}

function PinTagChipClick() {
  return (
    <Shot>
      <div className="flex items-center gap-2 bg-muted/20 px-3 py-3 font-mono text-[11px]">
        <span
          className="hl-tag hl-ink flex items-center gap-1 px-1 font-medium"
          style={{ '--hl': TEAL } as CSSProperties}
        >
          <IconTag aria-hidden className="size-3" />
          SenderCode
        </span>
        <Badge variant="outline" className="font-sans">
          <IconCheck aria-hidden />
          {m.copied()}
        </Badge>
      </div>
    </Shot>
  )
}

function PinOccurrence({ listed }: { listed?: boolean }) {
  const rows = [
    ['Line', 'Bolts'],
    ['Line[2]', 'Washers'],
    ['Line[3]', 'Nuts'],
  ]
  return (
    <div className="grid gap-2 bg-muted/20 px-3 py-3 font-mono text-[11px]">
      <div className="flex items-center gap-2">
        <span className="font-medium text-syntax-tag">Description</span>
        <span className="flex h-6 min-w-0 flex-1 items-center gap-1 rounded-md border bg-background pr-1 pl-1.5">
          <span className="flex-1 truncate">Washers</span>
          <span
            className={cn(
              'flex items-center gap-0.5 text-muted-foreground tabular-nums',
              listed && 'bg-muted px-1 text-foreground',
            )}
          >
            {listed ? '2/3' : '3'}
            {listed && <IconSelector aria-hidden className="size-3" />}
          </span>
          <IconCopy aria-hidden className="size-3 text-muted-foreground" />
        </span>
      </div>
      {listed && (
        <ol className="ml-auto w-48 border bg-popover p-1 shadow-md">
          {rows.map(([parent, value], i) => (
            <li
              key={parent}
              className={cn(
                'grid grid-cols-[1rem_minmax(0,1fr)] gap-x-2 px-1.5 py-1',
                i === 1 &&
                  'bg-accent/60 shadow-[inset_2px_0_var(--foreground)]',
              )}
            >
              <span className="text-right text-muted-foreground">{i + 1}</span>
              <span className="grid">
                <span className="truncate">{value}</span>
                <span className="truncate text-[10px] text-muted-foreground">
                  {m.pin_match_parent({ parent })}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

function PinOccurrences() {
  return (
    <BeforeAfter before={<PinOccurrence />} after={<PinOccurrence listed />} />
  )
}

function PinOccurrenceRows() {
  const rows = [
    ['Line', 'Bolts'],
    ['Line[2]', 'Washers'],
    ['Line[3]', 'Nuts'],
  ]
  const field = (value: string, current?: boolean) => (
    <span
      className={cn(
        'flex h-6 min-w-0 items-center gap-1 rounded-md border bg-background pr-1 pl-1.5',
        current && 'shadow-[inset_2px_0_var(--foreground)]',
      )}
    >
      <span className="flex-1 truncate">{value}</span>
      <IconCopy aria-hidden className="size-3 text-muted-foreground" />
    </span>
  )
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1 bg-muted/20 px-3 py-3 font-mono text-[11px]">
      <span className="font-medium text-syntax-tag">Description</span>
      <span className="px-1.5 font-sans text-muted-foreground">
        {m.pin_matches_count({ count: 3 })}
      </span>
      {rows.map(([parent, value], i) => (
        <Fragment key={parent}>
          <span className="flex justify-end gap-1.5 text-[10px] text-muted-foreground">
            <span>{parent}</span>
            <span>{i + 1}</span>
          </span>
          {field(value, i === 1)}
        </Fragment>
      ))}
    </div>
  )
}

function PinOccurrenceList() {
  return (
    <BeforeAfter
      before={<PinOccurrence listed />}
      after={<PinOccurrenceRows />}
    />
  )
}

function PinOccurrenceRevert() {
  return (
    <BeforeAfter before={<PinOccurrenceRows />} after={<PinOccurrence />} />
  )
}

function PinOccurrenceTree({
  tag = 'Description',
  rows = [
    ['Line[1]', 'Bolts'],
    ['Line[2]', 'Washers'],
    ['Line[3]', 'Nuts'],
  ],
  goTo,
}: {
  tag?: string
  rows?: Array<[string, string]>
  /** The tag name jumps to its occurrences; only its icon copies it. */
  goTo?: boolean
}) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1 bg-muted/20 px-3 py-3 font-mono text-[11px]">
      {goTo ? (
        <span className="flex items-center gap-1 font-medium text-syntax-tag">
          <IconTag aria-hidden className="size-3 opacity-60" />
          <span className="underline">{tag}</span>
        </span>
      ) : (
        <span className="font-medium text-syntax-tag">{tag}</span>
      )}
      <span className="px-1.5 font-sans whitespace-nowrap text-muted-foreground">
        {m.pin_matches_count({ count: rows.length })}
      </span>
      {rows.map(([parent, value], i) => (
        <Fragment key={parent}>
          <span
            className={cn(
              'relative flex h-6 max-w-36 min-w-0 items-center pl-4 text-[10px] text-muted-foreground',
              'before:absolute before:-top-1 before:left-1 before:w-px before:bg-muted-foreground/40',
              'after:absolute after:top-1/2 after:left-1 after:h-px after:w-1.5 after:bg-muted-foreground/40',
              i === rows.length - 1 ? 'before:bottom-1/2' : 'before:bottom-0',
              i === 1 && 'font-semibold text-foreground',
            )}
          >
            <span className="truncate">{parent}</span>
          </span>
          <span className="flex h-6 min-w-0 items-center gap-1 rounded-md border bg-background pr-1 pl-1.5">
            <span className="flex-1 truncate">{value}</span>
            <IconCopy aria-hidden className="size-3 text-muted-foreground" />
          </span>
        </Fragment>
      ))}
    </div>
  )
}

const DOLLAR_VARS = [
  '<Order>',
  '\t<Id>${$guid}</Id>',
  '\t<Ref>${$stuff$}</Ref>',
  '</Order>',
]

function DollarWrappedVars() {
  return (
    <BeforeAfter
      before={
        <Code
          lines={DOLLAR_VARS.map((line, i) =>
            i === 2 ? (
              <>
                {'\t'}
                <Syn k="punct">{'<'}</Syn>
                <Syn k="tag">Ref</Syn>
                <Syn k="punct">{'>'}</Syn>
                <span className="text-(--syntax-value) underline decoration-(--hl-red) decoration-wavy">
                  {'${$stuff$}'}
                </span>
                <Syn k="punct">{'</'}</Syn>
                <Syn k="tag">Ref</Syn>
                <Syn k="punct">{'>'}</Syn>
              </>
            ) : (
              line
            ),
          )}
        />
      }
      after={<Code lines={DOLLAR_VARS} />}
    />
  )
}

const NOTES = [
  '# Release',
  '',
  'Ships **today**.',
  '',
  '```mermaid',
  'graph LR',
  '  Edit --> Ship',
  '```',
]

/** A Markdown line as the editor colours it: markup steps back. */
function markdownLine(line: string): ReactNode {
  const heading = /^(#+ )(.*)$/.exec(line)
  if (heading)
    return (
      <>
        <Syn k="comment">{heading[1]}</Syn>
        <span className="font-semibold text-foreground">{heading[2]}</span>
      </>
    )
  const strong = /^(.*)\*\*(.+)\*\*(.*)$/.exec(line)
  if (strong)
    return (
      <>
        {strong[1]}
        <Syn k="comment">**</Syn>
        <span className="font-semibold">{strong[2]}</span>
        <Syn k="comment">**</Syn>
        {strong[3]}
      </>
    )
  return line.startsWith('```') ? <Syn k="comment">{line}</Syn> : line
}

function DiagramBox({ children }: { children: ReactNode }) {
  return (
    <span className="border bg-muted/40 px-2 py-1 text-[10px]">{children}</span>
  )
}

function MarkdownPreview() {
  return (
    <Shot>
      <Tabs>
        <Tab name="release.md" active />
      </Tabs>
      <div className="grid grid-cols-2 divide-x">
        <Code lines={NOTES} format={markdownLine} />
        <div className="grid content-start gap-2 p-3">
          <span className="text-sm font-semibold tracking-tight">Release</span>
          <span>
            Ships <strong className="font-semibold">today</strong>.
          </span>
          <div className="flex items-center justify-center gap-1.5 border p-3 text-muted-foreground">
            <DiagramBox>Edit</DiagramBox>
            <span aria-hidden>→</span>
            <DiagramBox>Ship</DiagramBox>
          </div>
        </div>
      </div>
    </Shot>
  )
}

const TODO = ['Call the carrier', 'Reprint <label> 42', '', 'Ship by Friday']

function SiteMark({ name, home }: { name: string; home?: string }) {
  return (
    <div className="flex h-10 items-center gap-4 px-3 text-xs">
      <span className="font-semibold">{name}</span>
      {home && <span className="text-muted-foreground">{home}</span>}
      <span className="text-muted-foreground">{m.nav_about()}</span>
      <span className="text-muted-foreground">{m.nav_changelog()}</span>
    </div>
  )
}

function RenamedSite() {
  return (
    <BeforeAfter
      before={<SiteMark name="XML Editor" />}
      after={<SiteMark name="Editor" />}
    />
  )
}

function HeaderWithoutRepeat() {
  return (
    <BeforeAfter
      before={<SiteMark name="Editor" home="Editor" />}
      after={<SiteMark name="Editor" />}
    />
  )
}

function PlainTextFile() {
  return (
    <Shot>
      <Tabs>
        <Tab name="todo.txt" active />
      </Tabs>
      <Code lines={TODO} format={(line) => line} />
    </Shot>
  )
}

function PinTagGoTo() {
  return (
    <BeforeAfter
      before={<PinOccurrenceTree />}
      after={<PinOccurrenceTree goTo />}
    />
  )
}

function PinOccurrenceRail() {
  return (
    <BeforeAfter before={<PinOccurrence />} after={<PinOccurrenceTree />} />
  )
}

function PinOccurrenceRepeated() {
  return (
    <BeforeAfter
      before={
        <PinOccurrenceTree
          tag="ItemNumber"
          rows={[
            ['ShipmentLines/ShipmentLine[1]', 'SKU-10001'],
            ['ShipmentLines/ShipmentLine[2]', 'SKU-10002'],
            ['Cartons/Carton[1]/Contents/Item', 'SKU-10001'],
            ['Cartons/Carton[2]/Contents/Item', 'SKU-10002'],
          ]}
        />
      }
      after={
        <PinOccurrenceTree
          tag="ItemNumber"
          rows={[
            ['ShipmentLine[1]', 'SKU-10001'],
            ['ShipmentLine[2]', 'SKU-10002'],
            ['Carton[1]/[...]', 'SKU-10001'],
            ['Carton[2]/[...]', 'SKU-10002'],
          ]}
        />
      }
    />
  )
}

function PinOccurrenceDiff() {
  return (
    <BeforeAfter
      before={
        <PinOccurrenceTree
          tag="LineNumber"
          rows={[
            ['ShipmentLine[1]/Detail', '1'],
            ['ShipmentLine[2]/Detail', '2'],
          ]}
        />
      }
      after={
        <PinOccurrenceTree
          tag="LineNumber"
          rows={[
            ['ShipmentLine[1]/[...]', '1'],
            ['ShipmentLine[2]/[...]', '2'],
          ]}
        />
      }
    />
  )
}

function figure(...parts: Array<ComponentType>): ComponentType {
  return function Preview() {
    return (
      <Figure>
        {parts.map((Part) => (
          <Part key={Part.name} />
        ))}
      </Figure>
    )
  }
}

function ZplWorkspace() {
  return (
    <BeforeAfter
      before={
        <>
          <Tabs>
            <Tab name="shipment.xml" active />
          </Tabs>
          <Code lines={['<shipment>', '  <id>4821</id>', '</shipment>']} />
        </>
      }
      after={
        <>
          <Tabs>
            <Tab name="shipment.xml" />
            <Tab name="label.zpl" active />
          </Tabs>
          <div className="grid grid-cols-2 divide-x">
            <Code lines={['<shipment>', '  <id>4821</id>', '</shipment>']} />
            <div>
              <Code
                lines={['^XA', '^FO20,20^FD4821^FS', '^XZ']}
                format={(line) => line}
              />
              <div className="border-t bg-muted p-3">
                <div className="mx-auto w-24 border border-black/20 bg-white p-3 font-mono text-black">
                  <span>4821</span>
                  <svg
                    viewBox="0 0 72 20"
                    className="mt-2 w-full"
                    aria-hidden="true"
                  >
                    {[
                      0, 4, 7, 12, 18, 21, 27, 31, 36, 42, 45, 50, 56, 61, 66,
                      70,
                    ].map((x) => (
                      <rect
                        key={x}
                        x={x}
                        width={(x % 3) + 1}
                        height="20"
                        fill="currentColor"
                      />
                    ))}
                  </svg>
                </div>
              </div>
            </div>
          </div>
          <StatusBar>
            <span>{m.zpl_preview_label()}</span>
            <span className="ml-auto">{m.zpl_status_one_label()}</span>
          </StatusBar>
        </>
      }
    />
  )
}

function ZplOneBar() {
  const label = (
    <div className="mx-auto w-20 border border-black/20 bg-white p-2 font-mono text-xs text-black">
      4821
    </div>
  )
  const code = (
    <Code
      lines={['^XA', '^FO20,20^FD4821^FS', '^XZ']}
      format={(line) => line}
    />
  )
  const row = 'flex items-center gap-3 border-b px-2 py-1.5 text-xs'
  return (
    <BeforeAfter
      before={
        <>
          <Tabs>
            <Tab name="label.zpl" active />
          </Tabs>
          <div className={row}>
            <span>{m.zpl_settings()}</span>
            <span className="ml-auto border px-1.5">PDF PNG ZPL</span>
          </div>
          <div className={row}>
            <span>{m.zpl_explain()}</span>
            <span>{m.zpl_sync_zoom()}</span>
          </div>
          <div className="border-b bg-muted p-3">{label}</div>
          <div className={row}>
            <span>{m.zpl_status_one_label()}</span>
            <span className="ml-auto">{m.zpl_zoom_fit_short()}</span>
          </div>
          {code}
        </>
      }
      after={
        <>
          <div className="flex items-center border-b">
            <div className="min-w-0 flex-1">
              <Tabs>
                <Tab name="label.zpl" active />
              </Tabs>
            </div>
            <div className="flex h-8 items-center gap-1.5 border-b bg-muted/60 px-2 text-xs text-muted-foreground">
              <IconAdjustmentsHorizontal className="size-3.5" />
              <span className="flex items-center gap-0.5 border px-1.5 text-foreground">
                {m.zpl_download()}
                <IconChevronDown className="size-3" />
              </span>
              <IconDots className="size-3.5" />
            </div>
          </div>
          <div className="relative bg-muted p-3 pb-9">
            {label}
            <span className="absolute bottom-1.5 left-1.5 border bg-background px-1.5 text-[11px] text-muted-foreground">
              {m.zpl_status_one_label()}
            </span>
            <span className="absolute right-1.5 bottom-1.5 border bg-background px-1.5 text-[11px] text-muted-foreground">
              {m.zpl_zoom_fit_short()}
            </span>
          </div>
          {code}
        </>
      }
    />
  )
}

function ZplPreviewOnTop() {
  const code = (
    <Code
      lines={['^XA', '^FO20,20^FD4821^FS', '^XZ']}
      format={(line) => line}
    />
  )
  const label = (
    <div className="bg-muted p-3">
      <div className="mx-auto w-20 border border-black/20 bg-white p-2 font-mono text-xs text-black">
        4821
      </div>
    </div>
  )
  return (
    <BeforeAfter
      before={
        <>
          {code}
          <div className="border-t">{label}</div>
        </>
      }
      after={
        <>
          <div className="border-b">{label}</div>
          {code}
        </>
      }
    />
  )
}

function ZplLoneToolbar() {
  const bar = (dim: boolean) => (
    <>
      <Tabs>
        <Tab name="label.zpl" active />
      </Tabs>
      <div className="flex items-center gap-3 border-b px-2 py-1.5 text-xs">
        <span>{m.zpl_explain()}</span>
        <span className={dim ? 'opacity-45' : undefined}>
          {m.zpl_sync_zoom()}
        </span>
        <span
          className={`ml-auto border px-2 py-0.5 ${dim ? 'opacity-45' : ''}`}
        >
          {m.zpl_compare_none()}
        </span>
      </div>
    </>
  )
  return <BeforeAfter before={bar(false)} after={bar(true)} />
}

function ZplSideBySide() {
  const code = (
    <Code
      lines={['^XA', '^FO20,20^FD4821^FS', '^XZ']}
      format={(line) => line}
    />
  )
  const label = (
    <div className="bg-muted p-3">
      <div className="mx-auto w-20 border border-black/20 bg-white p-2 font-mono text-xs text-black">
        4821
      </div>
    </div>
  )
  return (
    <BeforeAfter
      before={
        <>
          <Tabs>
            <Tab name="label.zpl" active />
          </Tabs>
          {code}
          <div className="border-t">{label}</div>
        </>
      }
      after={
        <>
          <Tabs>
            <Tab name="label.zpl" active />
          </Tabs>
          <div className="grid grid-cols-2 divide-x">
            {code}
            {label}
          </div>
        </>
      }
    />
  )
}

function PaneTabs() {
  const names = ['order.xml', 'response.xml']
  const lines = [
    ['<order>', '  <id>1042</id>', '</order>'],
    ['<response>', '  <id>1042</id>', '</response>'],
  ]
  return (
    <BeforeAfter
      before={
        <>
          <Tabs>
            {names.map((name, i) => (
              <Tab key={name} name={name} active={i === 0} />
            ))}
          </Tabs>
          <div className="grid grid-cols-2 divide-x">
            {names.map((name, i) => (
              <div key={name}>
                <StatusBar className="border-t-0 border-b">
                  <span className="truncate">{name}</span>
                </StatusBar>
                <Code lines={lines[i]} />
              </div>
            ))}
          </div>
        </>
      }
      after={
        <div className="grid grid-cols-2 divide-x">
          {names.map((name, i) => (
            <div key={name} className="min-w-0">
              <StatusBar className="border-t-0 border-b">
                <span className="truncate border-b-2 border-foreground py-2 font-medium">
                  {name}
                </span>
                <span className="ml-auto text-muted-foreground">
                  {m.pane_split()}
                </span>
              </StatusBar>
              <Code lines={lines[i]} />
            </div>
          ))}
        </div>
      }
    />
  )
}

function CardTabs() {
  const panes = [
    {
      tabs: [
        ['order.xml', BLUE],
        ['rates.json', GREEN],
      ],
      lines: ['<order>', '  <id>1042</id>', '</order>'],
    },
    {
      tabs: [['label.xml', PURPLE]],
      lines: ['<label>', '  <id>1042</id>', '</label>'],
    },
  ]
  const buttons = (split: boolean) => (
    <>
      {split && <IconLayoutColumns />}
      <IconDots />
    </>
  )
  // Stacked rather than side by side, so each pane has room for its tabs.
  return (
    <>
      <Shot label={m.changelog_before()}>
        <div className="grid grid-cols-2 divide-x">
          {panes.map((pane) => (
            <div key={pane.tabs[0][0]} className="min-w-0">
              <div className="flex h-8 items-stretch border-b text-[11px]">
                <div className="flex min-w-0 flex-1 items-stretch overflow-hidden px-1">
                  {pane.tabs.map(([name, color], i) => (
                    <span
                      key={name}
                      className={cn(
                        'flex shrink-0 items-center gap-1 px-1.5',
                        i === 0
                          ? 'shadow-[inset_0_-2px_var(--foreground)]'
                          : 'text-muted-foreground',
                      )}
                    >
                      <IconFileCode className="size-3 shrink-0 text-muted-foreground" />
                      <span
                        style={{ '--hl': color } as CSSProperties}
                        className="hl-tag hl-ink truncate px-1 leading-4"
                      >
                        {name}
                      </span>
                    </span>
                  ))}
                </div>
                <div className="flex shrink-0 items-center gap-1.5 px-2 text-muted-foreground [&_svg]:size-3.5">
                  {buttons(true)}
                </div>
              </div>
              <Code lines={pane.lines} />
            </div>
          ))}
        </div>
      </Shot>
      <Shot label={m.changelog_after()}>
        <div className="grid grid-cols-2 divide-x">
          {panes.map((pane, i) => (
            <div key={pane.tabs[0][0]} className="min-w-0">
              <SheetTabs end={buttons(i === panes.length - 1)}>
                {pane.tabs.map(([name, color], j) => (
                  <SheetTab
                    key={name}
                    name={name}
                    color={color}
                    active={j === 0}
                  />
                ))}
              </SheetTabs>
              <Code lines={pane.lines} />
            </div>
          ))}
        </div>
      </Shot>
    </>
  )
}

function TabFocusRing() {
  const pane = (ring: boolean) => (
    <>
      <SheetTabs>
        <SheetTab name="orders.xml" color={BLUE} />
        <div className="relative flex h-full">
          <SheetTab name="untitled-3.zpl" color={BLUE} active />
          {ring && (
            <span className="pointer-events-none absolute top-1 right-5 bottom-0.5 left-1 border-2 border-ring" />
          )}
        </div>
      </SheetTabs>
      <Code lines={['^XA', '^FO50,50^FDACME^FS', '^XZ']} format={(l) => l} />
    </>
  )
  return <BeforeAfter before={pane(true)} after={pane(false)} />
}

function TabClickOutline() {
  const pane = (outline: boolean) => (
    <>
      <SheetTabs>
        <SheetTab name="orders.xml" color={BLUE} />
        <div className="relative flex h-full">
          <SheetTab name="label.zpl" color={BLUE} active />
          {outline && (
            <span className="pointer-events-none absolute inset-0.5 bottom-0 rounded-t-md border-2 border-ring" />
          )}
        </div>
      </SheetTabs>
      <Code lines={['^XA', '^FO50,50^FDACME^FS', '^XZ']} format={(l) => l} />
    </>
  )
  return <BeforeAfter before={pane(true)} after={pane(false)} />
}

const WRAP_LINES = [
  '<order id="1042">',
  '  <note>Leave the parcel with the front desk if nobody answers the door after two rings.</note>',
  '</order>',
]

function WordWrap() {
  const pane = (wrap: boolean) => (
    <>
      <Code lines={WRAP_LINES} wrap={wrap} />
      <StatusBar>
        <div className="flex-1" />
        <span
          className={cn(
            'flex size-6 items-center justify-center',
            wrap && 'bg-muted text-foreground',
          )}
        >
          <IconTextWrap className="size-3.5" />
        </span>
      </StatusBar>
    </>
  )
  return <BeforeAfter before={pane(false)} after={pane(true)} />
}

function ZplTabSheet() {
  const pane = (joined: boolean) => (
    <div className={joined ? '[--sheet:var(--muted)]' : undefined}>
      <SheetTabs end={<IconDots />}>
        <SheetTab name="label.zpl" color={BLUE} active />
        <SheetTab name="label-3.zpl" color={BLUE} />
      </SheetTabs>
      <div className="bg-muted p-3">
        <div className="mx-auto w-20 border border-black/20 bg-white p-2 font-mono text-xs text-black">
          ACME
        </div>
      </div>
    </div>
  )
  return <BeforeAfter before={pane(false)} after={pane(true)} />
}

function ClosePane() {
  const panes = [
    { name: 'order.xml', color: BLUE, lines: ['<order>', '  <id>1042</id>'] },
    { name: 'label.xml', color: PURPLE, lines: ['<label>', '  <id>1042</id>'] },
  ]
  const split = (close: boolean) => (
    <div className="grid grid-cols-2 divide-x">
      {panes.map((pane, i) => (
        <div key={pane.name} className="min-w-0">
          <SheetTabs
            end={
              <>
                {close && <IconColumnsOff className="text-foreground" />}
                {i === panes.length - 1 && <IconLayoutColumns />}
                <IconDots />
              </>
            }
          >
            <SheetTab name={pane.name} color={pane.color} active />
          </SheetTabs>
          <Code lines={pane.lines} />
        </div>
      ))}
    </div>
  )
  return (
    <>
      <Shot label={m.changelog_before()}>{split(false)}</Shot>
      <Shot label={m.changelog_after()}>{split(true)}</Shot>
    </>
  )
}

function PaneButtonPlaces() {
  const panes = [
    { name: 'order.xml', color: BLUE, lines: ['<order>', '  <id>1042</id>'] },
    { name: 'label.xml', color: PURPLE, lines: ['<label>', '  <id>1042</id>'] },
  ]
  const split = (fixed: boolean) => (
    <div className="grid grid-cols-2 divide-x">
      {panes.map((pane, i) => {
        const first = i === 0
        const last = i === panes.length - 1
        return (
          <div key={pane.name} className="min-w-0">
            <SheetTabs
              end={
                <>
                  {(fixed ? last : true) && <IconColumnsOff />}
                  {(fixed ? first : last) && <IconLayoutColumns />}
                  <IconDots />
                </>
              }
            >
              <SheetTab name={pane.name} color={pane.color} active />
            </SheetTabs>
            <Code lines={pane.lines} />
          </div>
        )
      })}
    </div>
  )
  return (
    <>
      <Shot label={m.changelog_before()}>{split(false)}</Shot>
      <Shot label={m.changelog_after()}>{split(true)}</Shot>
    </>
  )
}

function ZplQuietStatus() {
  const preview = (status?: ReactNode) => (
    <div className="relative bg-muted p-3 pb-10">
      <div className="mx-auto w-20 border border-black/20 bg-white p-2 font-mono text-xs text-black">
        4821
      </div>
      <p className="mt-1.5 text-center text-[11px] text-muted-foreground">
        {m.zpl_label_caption({ index: 1, count: 1 })}
      </p>
      {status && (
        <span className="absolute bottom-1.5 left-1.5 flex gap-2 border bg-background px-1.5 text-[11px] text-muted-foreground">
          {status}
        </span>
      )}
    </div>
  )
  return (
    <BeforeAfter
      before={preview(
        <>
          <span>{m.zpl_status_one_label()}</span>
          <span>{m.zpl_status_no_problems()}</span>
        </>,
      )}
      after={preview()}
    />
  )
}

function ZplCentered() {
  const preview = (centered: boolean) => (
    <div
      className={cn(
        'flex h-40 flex-col items-center bg-muted p-3',
        centered && 'justify-center',
      )}
    >
      <div className="w-20 border border-black/20 bg-white p-2 font-mono text-xs text-black">
        4821
      </div>
      <p className="mt-1.5 text-center text-[11px] text-muted-foreground">
        {m.zpl_label_caption({ index: 1, count: 1 })}
      </p>
    </div>
  )
  return <BeforeAfter before={preview(false)} after={preview(true)} />
}

function BottomBarOverflow() {
  const profile = (name: string, color: string, active?: boolean) => (
    <span
      style={{ '--hl': color } as CSSProperties}
      className={cn(
        'inline-flex h-5 items-center gap-1.5 border px-1.5 not-first:border-l-0',
        active && 'hl-ink bg-(--hl)/15 font-medium',
      )}
    >
      <span className="size-1.5 rounded-full bg-(--hl)" />
      {name}
    </span>
  )
  const more = (count: number) => (
    <span className="inline-flex h-5 items-center gap-0.5 border px-1 font-mono">
      +{count}
      <IconChevronUp className="size-3" />
    </span>
  )
  const chips = [
    ['order', BLUE, 4],
    ['sku', PURPLE, 12],
    ['carrier', TEAL, 2],
    ['price', AMBER, 9],
    ['qty', GREEN, 1],
  ] as const
  const profiles = [
    ['Orders', BLUE],
    ['Rates', PURPLE],
    ['Labels', TEAL],
    ['Invoices', AMBER],
    ['Returns', GREEN],
    ['Legacy', BLUE],
  ] as const
  return (
    <BeforeAfter
      before={
        <StatusBar className="overflow-hidden border-t-0">
          {chips.map(([name, color, count]) => (
            <Chip key={name} name={name} color={color} count={count} />
          ))}
          <span className="flex">
            {profiles.map(([name, color], i) => (
              <span key={name} className="contents">
                {profile(name, color, i === 0)}
              </span>
            ))}
          </span>
        </StatusBar>
      }
      after={
        <StatusBar className="border-t-0">
          <Chip name="order" color={BLUE} count={4} />
          <Chip name="sku" color={PURPLE} count={12} />
          <Chip name="price" color={AMBER} count={9} />
          {more(2)}
          <span className="flex-1" />
          <span className="flex">
            {profile('Orders', BLUE, true)}
            {profile('Rates', PURPLE)}
            {profile('Labels', TEAL)}
            {profile('Invoices', AMBER)}
            {more(2)}
          </span>
        </StatusBar>
      }
    />
  )
}

function BottomBarMenus() {
  const dot = (color: string) => (
    <span
      style={{ '--hl': color } as CSSProperties}
      className="size-2 rounded-full bg-(--hl) ring-1 ring-background"
    />
  )
  return (
    <BeforeAfter
      before={
        <StatusBar className="border-t-0">
          <Chip name="order" color={BLUE} count={4} />
          <Chip name="sku" color={PURPLE} count={12} />
          <Chip name="price" color={AMBER} count={9} />
          <span className="border px-1 font-mono">+2</span>
          <span className="flex-1" />
          <span className="border px-1.5">Orders</span>
          <span className="border border-l-0 px-1.5">Rates</span>
          <span className="border border-l-0 px-1.5">Labels</span>
          <span className="border border-l-0 px-1 font-mono">+3</span>
        </StatusBar>
      }
      after={
        <StatusBar className="border-t-0">
          <span className="flex items-center gap-1.5 px-1.5 text-foreground">
            <span className="flex -space-x-0.5">
              {dot(BLUE)}
              {dot(PURPLE)}
              {dot(AMBER)}
              {dot(TEAL)}
              {dot(GREEN)}
            </span>
            {m.highlights_title()}
            <span className="font-mono text-[10px] text-muted-foreground">
              28
            </span>
            <IconChevronUp className="size-3" />
          </span>
          <span className="flex-1" />
          <span
            style={{ '--hl': BLUE } as CSSProperties}
            className="flex items-center gap-1.5 px-1.5"
          >
            {m.status_profile()}
            <span className="size-1.5 rounded-full bg-(--hl)" />
            <span className="hl-ink font-medium">Orders</span>
            <IconChevronUp className="size-3" />
          </span>
        </StatusBar>
      }
    />
  )
}

function NoticeSlot() {
  const profile = (
    <span
      style={{ '--hl': BLUE } as CSSProperties}
      className="flex items-center gap-1.5 px-1.5"
    >
      {m.status_profile()}
      <span className="size-1.5 rounded-full bg-(--hl)" />
      <span className="hl-ink font-medium">Orders</span>
      <IconChevronUp className="size-3" />
    </span>
  )
  const actions = (
    <span className="flex items-center gap-1 px-1.5 text-foreground">
      <IconWand className="size-3" />
      {m.action_format()}
    </span>
  )
  const notice = (
    <span className="flex items-center gap-1.5 px-1.5 text-foreground">
      <IconCheck className="size-3" />
      {m.copied()}
    </span>
  )
  return (
    <BeforeAfter
      before={
        <StatusBar className="border-t-0">
          <span className="flex-1" />
          <span className="relative flex items-center">
            {profile}
            <span className="absolute inset-y-0 right-0 flex items-center bg-[color-mix(in_oklab,var(--foreground)_5%,var(--background))] shadow-[inset_0_-1px_var(--border)]">
              {notice}
            </span>
          </span>
          {actions}
        </StatusBar>
      }
      after={
        <StatusBar className="border-t-0">
          <span className="flex flex-1 justify-end">{notice}</span>
          {profile}
          {actions}
        </StatusBar>
      }
    />
  )
}

const PROBLEM_LINES = ['<order>', '  <id>1042', '</order>', '<note/>']

function ProblemLanguage() {
  const pane = (problems: Array<string>) => (
    <>
      <Code lines={PROBLEM_LINES} marks={{ 1: 'remove', 3: 'remove' }} />
      <div className="border-t bg-destructive/5 px-3 py-2">
        <div className="mb-1 flex items-center gap-1.5 font-medium text-destructive">
          <IconAlertTriangle className="size-3.5" />
          {m.tree_errors({ count: problems.length })}
        </div>
        <ul className="space-y-0.5 text-muted-foreground">
          {problems.map((problem) => (
            <li key={problem} className="truncate">
              {problem}
            </li>
          ))}
        </ul>
      </div>
    </>
  )
  // Before, every reader got the English text; now a French one reads this.
  const fr = { locale: 'fr' } as const
  return (
    <BeforeAfter
      before={pane(['<id> is not closed', 'Only one root element is allowed'])}
      after={pane([
        m.parse_xml_not_closed({ name: 'id' }, fr),
        m.parse_xml_one_root({}, fr),
      ])}
    />
  )
}

function ExplorerPreview() {
  return (
    <BeforeAfter
      before={
        <>
          <Tabs>
            <Tab name="order.xml" active />
            <Tab name="query.sql" />
          </Tabs>
          <Code lines={ORDER} />
        </>
      }
      after={
        <div className="flex">
          <div className="min-w-0 flex-1">
            <Tabs>
              <Tab name="order.xml" active />
            </Tabs>
            <Code lines={ORDER} />
          </div>
          <div className="w-36 shrink-0 border-l">
            <div className="border-b px-3 py-2 font-medium">
              {m.explorer_title()}
            </div>
            <div className="space-y-2 p-3">
              <div className="flex items-center gap-1">
                <IconChevronDown className="size-3" />
                <IconFolderOpen className="size-3" />
                {m.explorer_root()}
              </div>
              <div className="bg-accent py-1 pl-4 text-accent-foreground">
                order.xml
              </div>
              <div className="pl-4">query.sql</div>
            </div>
          </div>
        </div>
      }
    />
  )
}

function ExplorerRows({ after }: { after?: boolean }) {
  return (
    <div className="w-48 space-y-0.5 p-2">
      <div
        className={
          after ? 'bg-muted/60 px-2 py-1 text-foreground' : 'flex bg-muted'
        }
      >
        {after ? (
          'order.xml'
        ) : (
          <>
            <span className="flex-1 bg-background/70 px-2 py-1">order.xml</span>
            <span className="px-2 py-1">…</span>
          </>
        )}
      </div>
      <div
        className={
          after
            ? 'bg-muted px-2 py-1 font-medium text-foreground'
            : 'bg-accent px-2 py-1 text-accent-foreground'
        }
      >
        query.sql
      </div>
      <div className="px-2 py-1 text-muted-foreground">notes.md</div>
    </div>
  )
}

function FolderFiles({ after }: { after?: boolean }) {
  const row = 'flex items-center gap-1.5 px-2 py-1 [&_svg]:size-3.5'
  return (
    <div className="w-48 space-y-0.5 p-2 text-muted-foreground">
      <div className={row}>
        <IconChevronDown />
        <IconFolder />
        img
      </div>
      <div className="ml-3 border-l pl-1">
        {after && (
          <div className={cn(row, 'opacity-50')}>
            <IconPhoto />
            logo.png
          </div>
        )}
      </div>
      <div className={cn(row, 'bg-muted font-medium text-foreground')}>
        <IconMarkdown />
        notes.md
      </div>
      {after && (
        <div className={cn(row, 'opacity-50')}>
          <IconFileDots />
          report.pdf
        </div>
      )}
    </div>
  )
}

function UnsupportedFiles() {
  return <BeforeAfter before={<FolderFiles />} after={<FolderFiles after />} />
}

function ExplorerHover() {
  return (
    <BeforeAfter before={<ExplorerRows />} after={<ExplorerRows after />} />
  )
}

function FolderWorkspaces() {
  return (
    <Shot>
      <WorkspacesView />
    </Shot>
  )
}

/** Since 1.31.0 the active tab's folders open in the explorer. */
function RevealActiveTab() {
  return (
    <BeforeAfter
      before={<WorkspacesView closed />}
      after={<WorkspacesView />}
    />
  )
}

/** The editor beside an explorer holding a folder opened from disk. */
function WorkspacesView({ closed }: { closed?: boolean }) {
  const row = 'flex items-center gap-1.5 px-2 py-1 [&_svg]:size-3.5'
  const nested = 'ml-3 border-l pl-1 text-muted-foreground'
  return (
    <div className="flex">
      <div className="min-w-0 flex-1">
        <Tabs>
          <Tab name="order.xml" active />
          <Tab name="rates.json" />
        </Tabs>
        <Code lines={ORDER} />
      </div>
      <div className="w-44 shrink-0 border-l">
        <div className="border-b px-3 py-2 font-medium">
          {m.explorer_title()}
        </div>
        <div className="p-2">
          <div className={cn(row, 'font-medium')}>
            <IconChevronDown />
            <IconBrowser />
            {m.explorer_browser()}
          </div>
          <div className={nested}>
            <div className={row}>
              <IconFileCode />
              notes.xml
            </div>
          </div>
          <div className={cn(row, 'mt-2 font-medium')}>
            <IconChevronDown />
            <IconFolderRoot />
            invoices
          </div>
          <div className={nested}>
            <div className={row}>
              {closed ? <IconChevronRight /> : <IconChevronDown />}
              <IconFolder />
              2026
            </div>
            {!closed && (
              <div className={nested}>
                <div
                  className={cn(row, 'bg-muted font-medium text-foreground')}
                >
                  <IconFileCode />
                  order.xml
                </div>
              </div>
            )}
            <div className={row}>
              <IconJson />
              rates.json
            </div>
          </div>
          <div className={cn(row, 'mt-2 font-medium')}>
            <IconChevronRight />
            <IconFolderRoot />
            labels
          </div>
        </div>
      </div>
    </div>
  )
}

/** Since 1.38.0 a browser file whose tab closes stays in the explorer. */
function ClosedTabsKept() {
  return (
    <BeforeAfter
      before={<ClosedTabView kept={false} />}
      after={<ClosedTabView kept />}
    />
  )
}

/** The editor after closing notes.xml, beside the browser's files. */
function ClosedTabView({ kept }: { kept: boolean }) {
  const row = 'flex items-center gap-1.5 px-2 py-1 [&_svg]:size-3.5'
  return (
    <div className="flex">
      <div className="min-w-0 flex-1">
        <Tabs>
          <Tab name="order.xml" active />
        </Tabs>
        <Code lines={ORDER} />
      </div>
      <div className="w-36 shrink-0 border-l">
        <div className="border-b px-3 py-2 font-medium">
          {m.explorer_title()}
        </div>
        <div className="p-2">
          <div className={cn(row, 'font-medium')}>
            <IconChevronDown />
            <IconBrowser />
            {m.explorer_browser()}
          </div>
          <div className="ml-3 border-l pl-1">
            {kept && (
              <div className={cn(row, 'text-muted-foreground')}>
                <IconFileCode />
                notes.xml
              </div>
            )}
            <div className={cn(row, 'bg-muted font-medium')}>
              <IconFileCode />
              order.xml
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function ExplorerHints() {
  const icon = 'flex size-6 items-center justify-center [&_svg]:size-3.5'
  return (
    <Shot>
      <div className="flex justify-end p-3 pb-16">
        <div className="relative w-56 border">
          <div className="flex items-center gap-1 border-b px-2 py-1.5">
            <span className="flex-1 font-medium">{m.explorer_title()}</span>
            <span className={icon}>
              <IconFilePlus />
            </span>
            <span className={icon}>
              <IconFolderPlus />
            </span>
            <span className={icon}>
              <IconUpload />
            </span>
            <span className={icon}>
              <IconFolderUp />
            </span>
            <span className={cn(icon, 'bg-muted')}>
              <IconFolderRoot />
            </span>
          </div>
          <div className="absolute top-full right-0 mt-1 flex w-52 flex-col gap-0.5 bg-foreground px-3 py-1.5 text-background">
            <span>{m.folder_open()}</span>
            <span className="text-background/70">{m.folder_open_hint()}</span>
          </div>
        </div>
      </div>
    </Shot>
  )
}

function ExplorerNewMenu() {
  const icon = 'flex size-6 items-center justify-center [&_svg]:size-3.5'
  const item = 'flex items-start gap-2 px-2 py-1 [&_svg]:mt-px [&_svg]:size-3.5'
  const section = 'px-2 pt-1.5 pb-0.5 text-[0.625rem] text-muted-foreground'
  return (
    <BeforeAfter
      className="h-56"
      before={
        <div className="p-3">
          <div className="flex items-center gap-1 border px-2 py-1.5">
            <span className="flex-1 font-medium">{m.explorer_title()}</span>
            {[
              IconFilePlus,
              IconFolderPlus,
              IconUpload,
              IconFolderUp,
              IconFolderRoot,
            ].map((Icon) => (
              <span key={Icon.displayName} className={icon}>
                <Icon />
              </span>
            ))}
          </div>
        </div>
      }
      after={
        <div className="relative p-3">
          <div className="flex items-center gap-1 border px-2 py-1.5">
            <span className="flex-1 font-medium">{m.explorer_title()}</span>
            <span className="flex h-6 items-center gap-1 border bg-muted px-2 [&_svg]:size-3">
              <IconPlus />
              {m.explorer_new()}
              <IconChevronDown />
            </span>
          </div>
          <div className="absolute top-12 right-3 w-56 border bg-popover py-1 shadow-md">
            <div className={section}>{m.explorer_in_browser()}</div>
            <div className={cn(item, 'bg-muted')}>
              <IconFilePlus />
              {m.file_new()}
            </div>
            <div className={section}>{m.explorer_from_device()}</div>
            <div className={item}>
              <IconUpload />
              <span className="grid">
                {m.explorer_import()}
                <span className="text-muted-foreground">
                  {m.explorer_import_hint()}
                </span>
              </span>
            </div>
            <div className={item}>
              <IconFolderRoot />
              <span className="grid">
                {m.folder_open()}
                <span className="text-muted-foreground">
                  {m.folder_open_desc()}
                </span>
              </span>
            </div>
          </div>
        </div>
      }
    />
  )
}

type CodeLook = 'filled' | 'framed' | 'quiet' | 'blue' | 'padded' | 'square'

const INLINE_CODE: Record<CodeLook, string> = {
  filled: 'rounded bg-muted px-1',
  framed: 'rounded border bg-muted px-1 text-[0.85em] font-medium',
  quiet: 'rounded-sm bg-muted px-[0.3em] text-[0.875em]',
  blue: 'rounded bg-(--hl-blue)/10 px-[0.3em] text-[0.85em] text-(--sql-keyword)',
  padded:
    'rounded bg-(--hl-blue)/10 px-[0.45em] py-[0.2em] text-[0.85em] text-(--sql-keyword)',
  square:
    'bg-(--hl-blue)/10 px-[0.45em] py-[0.2em] text-[0.85em] text-(--sql-keyword)',
}

function PreviewCode({ look }: { look: CodeLook }) {
  const line = (
    <span className="text-(--sql-keyword)">
      const <span className="text-foreground">doc = </span>
      <span className="text-(--sql-function)">parse</span>
      <span className="text-foreground">(</span>
      <span className="text-(--sql-string)">'&lt;a/&gt;'</span>
      <span className="text-foreground">)</span>
    </span>
  )
  return (
    <div className="grid gap-3 p-3">
      <span>
        Call <code className={cn('font-mono', INLINE_CODE[look])}>parse()</code>{' '}
        first.
      </span>
      {look === 'filled' ? (
        <pre className="rounded-md border bg-muted/40 px-2.5 py-2 font-mono">
          {line}
        </pre>
      ) : (
        <div
          className={cn(
            'overflow-hidden border',
            look !== 'square' && 'rounded-md',
          )}
        >
          <div className="flex h-7 items-center justify-between border-b pr-1 pl-2.5">
            <span className="font-mono text-muted-foreground">ts</span>
            {look === 'framed' ? (
              <Button variant="outline" size="xs" className="h-5">
                {m.md_code_copy()}
              </Button>
            ) : (
              <IconCopy
                aria-hidden
                className="mr-1 size-3 text-muted-foreground"
              />
            )}
          </div>
          <pre className="px-2.5 py-2 font-mono">{line}</pre>
        </div>
      )}
    </div>
  )
}

function CodeBlockFrame() {
  return (
    <BeforeAfter
      before={<PreviewCode look="filled" />}
      after={<PreviewCode look="framed" />}
    />
  )
}

function QuietCode() {
  return (
    <BeforeAfter
      before={<PreviewCode look="framed" />}
      after={<PreviewCode look="quiet" />}
    />
  )
}

function BlueCode() {
  return (
    <BeforeAfter
      before={<PreviewCode look="quiet" />}
      after={<PreviewCode look="blue" />}
    />
  )
}

function PaddedCode() {
  return (
    <BeforeAfter
      before={<PreviewCode look="blue" />}
      after={<PreviewCode look="padded" />}
    />
  )
}

function SquareCode() {
  return (
    <BeforeAfter
      before={<PreviewCode look="padded" />}
      after={<PreviewCode look="square" />}
    />
  )
}

function ObsidianVault() {
  const row = 'flex items-center gap-1.5 px-2 py-1 [&_svg]:size-3.5'
  const nested = 'ml-3 border-l pl-1 text-muted-foreground'
  return (
    <Shot>
      <div className="flex">
        <div className="min-w-0 flex-1">
          <Tabs>
            <Tab name="Plan.md" active />
          </Tabs>
          <div className="grid content-start gap-2 p-3">
            <span className="text-sm font-semibold tracking-tight">Plan</span>
            <span>
              Start from{' '}
              <span className="underline underline-offset-2">Ideas</span>, then{' '}
              <span className="text-muted-foreground underline decoration-dotted underline-offset-2">
                Budget
              </span>
              .
            </span>
            <div className="grid gap-1 border-l-2 border-foreground/25 bg-muted/50 px-3 py-1.5">
              <span className="font-medium">Tip</span>
              <span>
                Water{' '}
                <mark className="bg-foreground/10 px-px text-inherit">
                  the plants
                </mark>{' '}
                first.
              </span>
            </div>
          </div>
        </div>
        <div className="w-40 shrink-0 border-l">
          <div className="border-b px-3 py-2 font-medium">
            {m.explorer_title()}
          </div>
          <div className="p-2">
            <div className={cn(row, 'font-medium')}>
              <IconChevronDown />
              <IconNotebook />
              Notes
            </div>
            <div className={nested}>
              <div className={row}>
                <IconChevronDown />
                <IconFolder />
                Projects
              </div>
              <div className={nested}>
                <div
                  className={cn(row, 'bg-muted font-medium text-foreground')}
                >
                  <IconMarkdown />
                  Plan.md
                </div>
                <div className={row}>
                  <IconMarkdown />
                  Ideas.md
                </div>
              </div>
              <div className={row}>
                <IconMarkdown />
                Home.md
              </div>
            </div>
          </div>
        </div>
      </div>
    </Shot>
  )
}

const PASTED = [
  '# Trip',
  '',
  'The view from the top:',
  '',
  '![](attachements/img/image-20261107-091503.png)',
]

/** A note with an image pasted into it, saved in the folder and linked. */
function PastedImage() {
  return (
    <Shot>
      <Tabs>
        <Tab name="Trip.md" active />
      </Tabs>
      <div className="grid grid-cols-2 divide-x">
        <Code
          lines={PASTED}
          marks={{ 4: 'active' }}
          wrap
          format={(line) =>
            line.startsWith('![') ? (
              <Syn k="comment">{line}</Syn>
            ) : (
              markdownLine(line)
            )
          }
        />
        <div className="grid content-start gap-2 p-3">
          <span className="text-sm font-semibold tracking-tight">Trip</span>
          <span>The view from the top:</span>
          <div className="flex aspect-video items-center justify-center border bg-muted/40 text-muted-foreground">
            <IconPhoto className="size-6" stroke={1.5} />
          </div>
        </div>
      </div>
    </Shot>
  )
}

function ImageFiles() {
  return (
    <Shot>
      <Tabs>
        <Tab active name="image.png" />
      </Tabs>
      <div className="flex items-center justify-between border-b px-3 py-2 text-xs text-muted-foreground">
        <span>{m.image_preview()} · 640 × 480</span>
        <span>{m.image_actual()}</span>
      </div>
      <div className="flex h-40 items-center justify-center bg-muted/20">
        <IconPhoto className="size-24 text-muted-foreground" stroke={1} />
      </div>
      <StatusBar>{m.file_download()}</StatusBar>
    </Shot>
  )
}

function MarkdownPdf() {
  return (
    <Shot>
      <Tabs>
        <Tab name="notes.md" active />
      </Tabs>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 p-5">
        <div className="grid gap-2 text-xs">
          <span className="flex items-center gap-2">
            <IconFolder className="size-4" />
            {m.explorer_new_folder()}
          </span>
          <span className="ml-4 font-mono text-muted-foreground">01.md</span>
          <span className="ml-4 font-mono text-muted-foreground">02.md</span>
        </div>
        <IconChevronRight className="size-4 text-muted-foreground" />
        <div className="border bg-background p-3">
          <div className="mb-3 text-xs font-medium">{m.md_preview()}</div>
          <Bar className="mb-2 w-3/4" />
          <Bar className="mb-3 w-full" />
          <div className="border">
            <Code lines={['const pdf = true']} format={(line) => line} />
          </div>
        </div>
      </div>
      <StatusBar>
        <IconDownload className="mx-1 size-3.5" />
        {m.md_pdf_folder()}
      </StatusBar>
    </Shot>
  )
}

function FileTitleAndLogo() {
  return (
    <BeforeAfter
      before={
        <>
          <StatusBar>
            <span className="size-4 rounded bg-foreground" />
            {site.name}
          </StatusBar>
          <Tabs>
            <Tab name="invoice.xml" active />
          </Tabs>
          <Code lines={ORDER} />
        </>
      }
      after={
        <>
          <StatusBar>
            <Logo className="size-4" />
            <span>invoice.xml | {site.name}</span>
          </StatusBar>
          <Tabs>
            <Tab name="invoice.xml" active />
          </Tabs>
          <Code lines={ORDER} />
        </>
      }
    />
  )
}

/** A printed page of a note: black like the dark theme, or white paper. Literal colours, as paper doesn't follow the theme. */
/* eslint-disable puuid/design-tokens -- printed paper keeps its own colours */
function PdfPage({ dark }: { dark?: boolean }) {
  const bar = cn('h-1.5', dark ? 'bg-neutral-700' : 'bg-neutral-200')
  return (
    <div className="p-5">
      <div
        className={cn(
          'mx-auto grid w-40 gap-2 border p-3 shadow-sm',
          dark
            ? 'border-neutral-800 bg-neutral-950 text-neutral-100'
            : 'border-neutral-200 bg-white text-neutral-900',
        )}
      >
        <span className="text-xs font-semibold tracking-tight">Release</span>
        <div className={cn(bar, 'w-full')} />
        <div className={cn(bar, 'w-3/4')} />
        <div
          className={cn(
            'border px-2 py-1 font-mono text-[10px]',
            dark
              ? 'border-neutral-800 text-neutral-400'
              : 'border-neutral-200 text-neutral-500',
          )}
        >
          const pdf = true
        </div>
      </div>
    </div>
  )
}
/* eslint-enable puuid/design-tokens */

function LightPdf() {
  return <BeforeAfter before={<PdfPage dark />} after={<PdfPage />} />
}

const EMBEDDING = ['# Plan', '', 'Start from:', '', '![[Ideas]]']

/** A note embedding another, shown in place in the preview. */
function NoteEmbeds() {
  return (
    <Shot>
      <Tabs>
        <Tab name="Plan.md" active />
      </Tabs>
      <div className="grid grid-cols-2 divide-x">
        <Code lines={EMBEDDING} format={markdownLine} />
        <div className="grid content-start gap-2 p-3">
          <span className="text-sm font-semibold tracking-tight">Plan</span>
          <span>Start from:</span>
          <div className="grid gap-1.5 border-l-2 pl-3">
            <span className="text-[10px] text-muted-foreground">Ideas</span>
            <span className="font-semibold tracking-tight">Ideas</span>
            <Bar className="w-full" />
            <Bar className="w-2/3" />
          </div>
        </div>
      </div>
    </Shot>
  )
}

const meta = (text: string) => <Syn k="comment">{text}</Syn>

/** Markdown in the editor, faintly styled or formatted as the preview shows it. */
function MarkdownLines({ formatted }: { formatted?: boolean }) {
  const style = (className: string) => (formatted ? className : undefined)
  return (
    <Code
      lines={[
        <>
          {meta('# ')}
          <span
            className={cn(
              'font-semibold text-foreground',
              style('text-[1.5em] leading-none'),
            )}
          >
            Release
          </span>
        </>,
        '',
        <>
          Ships {meta('__')}
          <span className={formatted ? 'font-bold' : 'font-semibold'}>
            today
          </span>
          {meta('__')}, {meta('_')}
          <span className="italic">maybe</span>
          {meta('_')}.
        </>,
        <>
          Run {meta('`')}
          <span className={style('bg-(--hl-blue)/10 text-(--sql-keyword)')}>
            deploy
          </span>
          {meta('`')} and {meta('==')}
          <span className={style('bg-(--hl-amber)/30')}>check</span>
          {meta('==')}.
        </>,
      ]}
    />
  )
}

function FormattedMarkdown() {
  return (
    <BeforeAfter
      before={<MarkdownLines />}
      after={<MarkdownLines formatted />}
    />
  )
}

function FenceLines({ coloured }: { coloured?: boolean }) {
  const tone = (color: string, text: string) => (
    <span style={coloured ? { color } : undefined}>{text}</span>
  )
  return (
    <Code
      marks={coloured ? { 1: 'code', 2: 'code', 3: 'code', 4: 'code' } : {}}
      lines={[
        'Install it:',
        <>
          {meta('```')}
          {meta('ts')}
        </>,
        <>
          {tone('var(--sql-keyword)', 'const')} site{' '}
          {tone('var(--sql-operator)', '=')}{' '}
          {tone('var(--sql-function)', 'load')}(
          {tone('var(--sql-string)', "'docs'")})
        </>,
        <>{tone('var(--sql-comment)', '// ready')}</>,
        meta('```'),
      ]}
    />
  )
}

function ColouredFences() {
  return <BeforeAfter before={<FenceLines />} after={<FenceLines coloured />} />
}

function FormattedFence({ formatted }: { formatted?: boolean }) {
  const k = (text: string) => (
    <span style={{ color: 'var(--sql-keyword)' }}>{text}</span>
  )
  const str = (text: string) => (
    <span style={{ color: 'var(--sql-string)' }}>{text}</span>
  )
  const marks = formatted
    ? { 0: 'code', 1: 'code', 2: 'code', 3: 'code', 4: 'code', 5: 'code' }
    : { 0: 'code', 1: 'code', 2: 'code', 3: 'code' }
  return (
    <Code
      marks={marks as Partial<Record<number, 'code'>>}
      lines={
        formatted
          ? [
              meta('```ts'),
              <>
                {k('const')} test = {str('"123"')};
              </>,
              <>
                {k('function')} a() {'{'}
              </>,
              <>
                {'  '}
                {k('return')} test;
              </>,
              '}',
              meta('```'),
            ]
          : [
              meta('```ts'),
              <>
                {k('const')} test={str("'123'")}
              </>,
              <>
                {k('function')} a(){'{'}
                {k('return')} test{'}'}
              </>,
              meta('```'),
            ]
      }
      format={(line) => line}
    />
  )
}

function FormattedFences() {
  return (
    <BeforeAfter
      before={<FormattedFence />}
      after={<FormattedFence formatted />}
    />
  )
}

/** Markdown prose before and after Format, as Prettier and markdownlint lay it out. */
function FormattedProse() {
  const lines = (formatted?: boolean) =>
    formatted
      ? [
          meta('# Notes'),
          '',
          '- _one_',
          '- **two**',
          '',
          'See <https://example.com>',
        ]
      : [
          'Notes',
          meta('====='),
          '* *one*',
          '+ __two__',
          '',
          '',
          'See https://example.com   ',
        ]
  return (
    <BeforeAfter
      before={<Code lines={lines()} format={(line) => line} />}
      after={<Code lines={lines(true)} format={(line) => line} />}
    />
  )
}

function SettingsOnPlainFiles() {
  const bar = (settings?: boolean) => (
    <StatusBar className="border-t-0">
      <div className="flex-1" />
      <span className="flex items-center gap-1 px-1.5 text-foreground">
        <IconWand className="size-3.5" />
        {m.action_format()}
      </span>
      {settings && (
        <span className="flex items-center gap-1 px-1.5 text-foreground">
          <IconAdjustmentsHorizontal className="size-3.5" />
          {m.editor_settings()}
        </span>
      )}
      <span aria-hidden className="mx-1 h-4 w-px bg-border" />
      <span className="px-1.5">{m.md_pdf_export()}</span>
    </StatusBar>
  )
  return <BeforeAfter before={bar()} after={bar(true)} />
}

function SingleTilde({ struck }: { struck?: boolean }) {
  return (
    <Code
      lines={[
        <>
          {meta('~~')}
          <span className="line-through">gone</span>
          {meta('~~')}{' '}
          {struck ? (
            <>
              {meta('~')}
              <span className="line-through">gone</span>
              {meta('~')}
            </>
          ) : (
            '~gone~'
          )}
        </>,
      ]}
    />
  )
}

function SingleTildeStrike() {
  return <BeforeAfter before={<SingleTilde />} after={<SingleTilde struck />} />
}

function TableHelpers() {
  const cols = 6
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Shot className="h-40">
        <Code
          lines={['## Team', '', '/table']}
          format={(line) => line}
          marks={{ 2: 'active' }}
        />
        <div className="absolute top-20 left-10 grid gap-1.5 border bg-popover p-1.5">
          <div
            className="grid gap-0.5"
            style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
          >
            {Array.from({ length: cols * 3 }, (_, index) => (
              <span
                key={index}
                className={
                  index % cols < 3 && index < cols * 2
                    ? 'size-2.5 border border-foreground bg-foreground'
                    : 'size-2.5 border'
                }
              />
            ))}
          </div>
          <span className="text-center font-mono text-[10px] text-muted-foreground">
            {m.md_table_size({ cols: 3, rows: 2 })}
          </span>
        </div>
      </Shot>
      <Shot className="h-40">
        <Code
          className="pt-11"
          format={(line) => line}
          lines={[
            '| Name  | Role    |',
            meta('| ----- | ------- |'),
            '| Ada   | Eng     |',
            '| Grace | Admiral |',
          ]}
          marks={{ 2: 'active' }}
        />
        <div className="absolute top-2 left-8 flex items-center gap-1.5 border bg-popover px-2 py-1 text-[11px] whitespace-nowrap">
          <span className="flex items-center gap-0.5">
            <IconPlus className="size-3" />
            {m.md_table_row()}
          </span>
          <span className="flex items-center gap-0.5">
            <IconPlus className="size-3" />
            {m.md_table_column()}
          </span>
          <span aria-hidden className="h-3 w-px bg-border" />
          <IconAlignLeft className="size-3" />
          <IconAlignCenter className="size-3" />
          <IconAlignRight className="size-3" />
          <span aria-hidden className="h-3 w-px bg-border" />
          <span className="flex items-center gap-0.5">
            {m.md_table_delete()}
            <IconChevronDown className="size-3" />
          </span>
        </div>
      </Shot>
    </div>
  )
}

/** A Markdown table in the preview, from rules under rows to a full grid. */
function RuledTables() {
  const grid = (ruled?: boolean) => {
    const cell = ruled
      ? 'border px-2 py-1 text-left'
      : 'border-b py-1 pr-2 text-left'
    return (
      <Shot className="p-4">
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className={ruled ? 'bg-muted' : undefined}>
              <th className={cn(cell, 'font-medium')}>Name</th>
              <th className={cn(cell, 'font-medium')}>Role</th>
            </tr>
          </thead>
          <tbody>
            {[
              ['Ada', 'Eng'],
              ['Grace', 'Admiral'],
            ].map((row) => (
              <tr key={row[0]}>
                {row.map((value) => (
                  <td key={value} className={cell}>
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Shot>
    )
  }
  return <BeforeAfter before={grid()} after={grid(true)} />
}

/** Markdown tables, from a plain grid to a sheet with letters, numbers and stripes. */
function SheetTables() {
  const rows = [
    ['Ada', 'Eng'],
    ['Grace', 'Admiral'],
    ['Alan', 'Math'],
  ]
  const before = (
    <Shot className="p-4">
      <table className="w-full border-collapse text-[11px]">
        <thead>
          <tr className="bg-muted">
            <th className="border px-2 py-1 text-left font-medium">Name</th>
            <th className="border px-2 py-1 text-left font-medium">Role</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((value) => (
                <td key={value} className="border px-2 py-1">
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Shot>
  )
  const after = (
    <Shot className="p-4">
      <table className="md-table text-[11px]">
        <thead>
          <tr>
            <th>Name</th>
            <th>Role</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((value) => (
                <td key={value}>{value}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Shot>
  )
  return <BeforeAfter before={before} after={after} />
}

/** `` `code`{.colour} `` as typed, with the colours offered on `{`, and as previewed. */
function ColoredInlineCode() {
  const fade = (text: string) => (
    <span className="text-(--syntax-meta)">{text}</span>
  )
  const typed = (text: string, color: HighlightPreset) => (
    <>
      {fade('`')}
      <span className="md-code-color" style={codeColorStyle(color)}>
        {text}
      </span>
      {fade('`')}
      {fade(`{.${color}}`)}
    </>
  )
  const shown = (text: string, color: HighlightPreset) => (
    <code
      className="md-code-color px-[0.45em] py-[0.2em] font-mono text-[0.85em]"
      style={codeColorStyle(color)}
    >
      {text}
    </code>
  )
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Shot className="h-40">
        <Code
          format={(line) => line}
          marks={{ 2: 'active' }}
          lines={[
            <>Run {typed('deploy', 'red')},</>,
            <>then {typed('check', 'green')}.</>,
            <>
              Ship {fade('`')}
              <span className="md-code-color" style={codeColorStyle('blue')}>
                today
              </span>
              {fade('`{}')}
            </>,
          ]}
        />
        <ul className="absolute top-[4.25rem] left-[6.5rem] border bg-popover p-1 font-mono text-[11px] leading-6">
          {HIGHLIGHT_PRESETS.slice(0, 3).map((color, i) => (
            <li
              key={color}
              className={cn(
                'flex items-center px-2 text-muted-foreground',
                i === 1 && 'bg-secondary',
              )}
            >
              <span
                className="mr-2 size-2 rounded-full"
                style={{ backgroundColor: highlightCss(color) }}
              />
              <span className="text-foreground">{`{.${color}}`}</span>
              <span className="ml-4 font-sans">{colorLabel(color)}</span>
            </li>
          ))}
        </ul>
      </Shot>
      <Shot className="grid h-40 content-start gap-3 p-4 text-[13px]">
        <p>
          Run {shown('deploy', 'red')}, then {shown('check', 'green')}.
        </p>
        <p>Ship {shown('today', 'purple')}.</p>
      </Shot>
    </div>
  )
}

/** Coloured code as an HTML tag instead of `{.red}`, with the palette above it. */
function HtmlCodeColors() {
  const fade = (text: string) => (
    <span className="text-(--syntax-meta)">{text}</span>
  )
  const red = (text: string) => (
    <span className="md-code-color" style={codeColorStyle('red')}>
      {text}
    </span>
  )
  return (
    <BeforeAfter
      className="h-32"
      before={
        <Code
          format={(line) => line}
          lines={[
            '## Release',
            '',
            '',
            <>
              {fade('`')}
              {red('deploy')}
              {fade('`{.red}')} ships today.
            </>,
          ]}
        />
      }
      after={
        <>
          <Code
            wrap
            format={(line) => line}
            marks={{ 3: 'active' }}
            lines={[
              '## Release',
              '',
              '',
              <>
                {fade('<code style="color: red">')}
                {red('deploy')}
                {fade('</code>')} ships today.
              </>,
            ]}
          />
          <div className="absolute top-[2.125rem] left-8 border bg-popover">
            <CodeColorPicker value="red" onSelect={() => undefined} />
          </div>
        </>
      }
    />
  )
}

function HtmlCodeAsBackticks() {
  const fade = (text: string) => (
    <span className="text-(--syntax-meta)">{text}</span>
  )
  const red = (text: string) => (
    <span className="md-code-color" style={codeColorStyle('red')}>
      {text}
    </span>
  )
  const line = (open: string, close: string) => (
    <>
      Run {fade(open)}
      {red('deploy')}
      {fade(close)} today.
    </>
  )
  return (
    <BeforeAfter
      className="h-24"
      before={
        <Code
          format={(text) => text}
          lines={[
            '## Release',
            '',
            line('<code style="color: red">', '</code>'),
          ]}
        />
      }
      after={
        <Code
          format={(text) => text}
          lines={['## Release', '', line('`', '`')]}
        />
      }
    />
  )
}

function SqlColoursEverywhere() {
  return (
    <BeforeAfter
      before={
        <div className="syntax-greyscale">
          <Code lines={ORDER} />
        </div>
      }
      after={<Code lines={ORDER} />}
    />
  )
}

function CodeFonts() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {codeFonts
        .filter((font) => !('text' in font))
        .map((font) => (
          <Shot key={font.id} label={font.name}>
            <div style={{ [CODE_FONT_PROPERTY]: font.stack } as CSSProperties}>
              <Code lines={ORDER} />
            </div>
          </Shot>
        ))}
    </div>
  )
}

/** A note in source with the preview beside it, then live: rendered in place, the caret's line as written. */
function MarkdownLivePreview() {
  const lines = (live: boolean) => {
    const mark = (text: string) => (live ? null : meta(text))
    return [
      <>
        {mark('# ')}
        <span className="text-[1.5em] leading-none font-semibold text-foreground">
          Release
        </span>
      </>,
      <>
        {live ? <span className="text-muted-foreground">•</span> : meta('-')}{' '}
        Ships {mark('**')}
        <span className="font-bold">today</span>
        {mark('**')}
      </>,
      <>
        {live ? (
          <input
            type="checkbox"
            readOnly
            aria-hidden
            tabIndex={-1}
            className="mr-1.5 align-[-0.1em] accent-foreground"
          />
        ) : (
          meta('- [ ] ')
        )}
        Run {mark('`')}
        <span className="bg-(--hl-blue)/10 text-(--sql-keyword)">deploy</span>
        {mark('`')}
      </>,
      <>
        See {meta('[')}
        <span className="underline underline-offset-2">notes</span>
        {meta('](./notes.md)')}
      </>,
    ]
  }
  const bar = (on: boolean) => (
    <StatusBar className="justify-end">
      <span
        className={cn(
          'inline-flex h-6 items-center gap-1 px-2',
          on && 'bg-muted text-foreground',
        )}
      >
        <IconEyeEdit className="size-3.5" />
        {m.md_live_toggle()}
      </span>
    </StatusBar>
  )
  return (
    <BeforeAfter
      before={
        <>
          <Code format={(text) => text} lines={lines(false)} />
          {bar(false)}
        </>
      }
      after={
        <>
          <Code
            format={(text) => text}
            lines={lines(true)}
            marks={{ 3: 'active' }}
          />
          {bar(true)}
        </>
      }
    />
  )
}

/** Live preview's code and tables: as written before, as a block and a grid after. */
function LiveCodeAndTables() {
  const MUTED = 'bg-foreground/4'
  return (
    <BeforeAfter
      before={
        <Code
          format={(text) => text}
          lines={[
            meta('```sql'),
            'select * from orders',
            meta('```'),
            '',
            <>
              {meta('| ')}Name{meta(' | ')}Qty{meta(' |')}
            </>,
            meta('| ---- | --: |'),
            <>
              {meta('| ')}Pen {meta(' | ')} 12{meta(' |')}
            </>,
          ]}
        />
      }
      after={
        <div className="grid gap-2 py-2 font-mono text-[11px] leading-5">
          <div className={cn('mx-0 border-y', MUTED)}>
            <div className="px-3 text-[0.85em] text-muted-foreground">sql</div>
            <div className="px-3 pb-1">
              <span className="text-(--sql-keyword)">select</span> * from orders
            </div>
          </div>
          <table className="mx-3 w-auto border-collapse">
            <thead>
              <tr>
                <th
                  className={cn('border px-2.5 text-left font-semibold', MUTED)}
                >
                  Name
                </th>
                <th
                  className={cn(
                    'border px-2.5 text-right font-semibold',
                    MUTED,
                  )}
                >
                  Qty
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border px-2.5 shadow-[inset_0_0_0_1px_var(--ring)]">
                  Pen
                </td>
                <td className="border px-2.5 text-right">12</td>
              </tr>
            </tbody>
          </table>
        </div>
      }
    />
  )
}

/** A live preview table: cells as written before, drawn as they read after. */
function LiveTableCells() {
  const MUTED = 'bg-foreground/4'
  const grid = (cells: [ReactNode, ReactNode]) => (
    <table className="m-3 w-auto border-collapse font-mono text-[11px] leading-5 whitespace-nowrap">
      <thead>
        <tr>
          <th className={cn('border px-2.5 text-left font-semibold', MUTED)}>
            Task
          </th>
          <th className={cn('border px-2.5 text-left font-semibold', MUTED)}>
            Notes
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td className="border px-2.5">{cells[0]}</td>
          <td className="border px-2.5">{cells[1]}</td>
        </tr>
      </tbody>
    </table>
  )
  return (
    <BeforeAfter
      before={grid(['**Ship** it', 'Run `deploy` on ==Friday=='])}
      after={grid([
        <>
          <strong>Ship</strong> it
        </>,
        <>
          Run{' '}
          <span className="bg-(--hl-blue)/10 text-(--sql-keyword)">deploy</span>{' '}
          on <span className="bg-(--hl-amber)/30">Friday</span>
        </>,
      ])}
    />
  )
}

function SharedLinkRequest({ name }: { name: string }) {
  return (
    <>
      <StatusBar className="border-t-0 border-b bg-muted/60">
        <IconShare className="size-3" />
        <span className="font-mono">order-2.xml</span>
      </StatusBar>
      <div className="grid gap-3 p-4">
        <p className="font-medium">{m.share_open_title({ name })}</p>
        <p className="text-muted-foreground">{m.share_open_description()}</p>
        <div className="flex justify-end">
          <Button size="sm">{m.share_open_confirm()}</Button>
        </div>
      </div>
    </>
  )
}

function LatestSharedLink() {
  return (
    <BeforeAfter
      before={<SharedLinkRequest name="order-1.xml" />}
      after={<SharedLinkRequest name="order-2.xml" />}
    />
  )
}

function FileMovePreview({ feedback = false }: { feedback?: boolean }) {
  const view = (moved: boolean) => (
    <div className="p-3 text-xs">
      <div className="flex items-center gap-2">
        <IconFolderRoot className="size-4" />
        {m.folder_on_device()}
      </div>
      {(!moved || feedback) && (
        <div
          className={cn(
            'ml-6 py-2 font-mono',
            feedback && moved && 'opacity-40',
          )}
        >
          notes.xml
        </div>
      )}
      <div
        className={cn(
          'ml-3 border-l p-2',
          feedback &&
            moved &&
            'bg-muted/60 outline outline-1 -outline-offset-1 outline-foreground/50',
        )}
      >
        <div className="flex items-center gap-2">
          <IconFolder className="size-4" />
          {m.explorer_new_folder()}
        </div>
        {moved && <div className="ml-6 bg-muted p-2 font-mono">notes.xml</div>}
      </div>
      <StatusBar>{m.explorer_move()}</StatusBar>
    </div>
  )
  return <BeforeAfter before={view(false)} after={view(true)} />
}

function DragFeedbackPreview() {
  return <FileMovePreview feedback />
}

const PLAIN_NOTES = [
  '# Notes',
  '',
  'Ship the label fix on Friday.',
  '- Check printer DPI',
]

function PlainGutters({ trimmed }: { trimmed?: boolean }) {
  return (
    <>
      <Tabs>
        <Tab name="notes.md" active />
      </Tabs>
      <Code
        lines={PLAIN_NOTES.map((line) => (
          <>
            {!trimmed && <span className="inline-block w-7" />}
            {line}
          </>
        ))}
      />
    </>
  )
}

function PlainFileGutters() {
  return (
    <BeforeAfter before={<PlainGutters />} after={<PlainGutters trimmed />} />
  )
}

const FENCE_ROWS: Array<[number, 'text' | 'open' | 'code' | 'close', string]> =
  [
    [1, 'text', 'Notes'],
    [2, 'text', ''],
    [3, 'open', 'js'],
    [4, 'code', "const total = '128.00'"],
    [5, 'close', ''],
  ]

function FenceGutter({ numbered }: { numbered?: boolean }) {
  return (
    <>
      <Tabs>
        <Tab name="notes.md" active />
      </Tabs>
      <div className="py-2 font-mono text-[11px] leading-5">
        {FENCE_ROWS.map(([n, kind, text]) => {
          const fence = kind === 'open' || kind === 'close'
          const tall = numbered || kind === 'open'
          return (
            <div
              key={n}
              className={cn(
                'flex pr-3',
                kind !== 'text' && 'bg-foreground/4',
                kind === 'open' && 'shadow-[inset_0_1px_0_var(--border)]',
                kind === 'close' && 'shadow-[inset_0_-1px_0_var(--border)]',
                !tall && 'h-1.5',
              )}
            >
              <span className="w-8 shrink-0 pr-3 text-right text-(--syntax-gutter)">
                {(!fence || numbered) && n}
              </span>
              <span
                className={cn(
                  'whitespace-pre',
                  kind === 'open' && 'text-muted-foreground',
                )}
              >
                {text}
              </span>
            </div>
          )
        })}
      </div>
    </>
  )
}

function FenceGutterPreview() {
  return (
    <BeforeAfter before={<FenceGutter />} after={<FenceGutter numbered />} />
  )
}

/** A line of live preview, its inline code bare or padded like the preview's. */
function LiveInlineCode({ padded = false }: { padded?: boolean }) {
  return (
    <div className="p-3 font-mono">
      Run{' '}
      <span
        className={
          padded ? 'md-inline-code' : 'bg-(--hl-blue)/10 text-(--sql-keyword)'
        }
      >
        deploy
      </span>{' '}
      now.
    </div>
  )
}

function LiveInlineCodePreview() {
  return (
    <BeforeAfter
      before={<LiveInlineCode />}
      after={<LiveInlineCode padded />}
    />
  )
}

/** Markdown's text in Times New Roman, its inline code and fence still monospace. */
function SerifText() {
  const times = codeFonts.find((font) => font.id === 'times-new-roman')!
  return (
    <Shot label={times.name}>
      <div
        className="grid gap-2 p-3 text-sm"
        style={{ fontFamily: times.text }}
      >
        <p className="text-base font-semibold">Release notes</p>
        <p>
          Run <span className="md-inline-code">deploy</span> once the checks
          pass.
        </p>
        <div className="border bg-muted/40">
          <Code lines={ORDER} />
        </div>
      </div>
    </Shot>
  )
}

function CenteredBlocks() {
  const page = (centered: boolean) => (
    <div className={cn('grid gap-3 p-4', centered && 'justify-items-center')}>
      <table className="md-table text-[11px]">
        <thead>
          <tr>
            <th>Name</th>
            <th>Role</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Ada</td>
            <td>Eng</td>
          </tr>
          <tr>
            <td>Grace</td>
            <td>Admiral</td>
          </tr>
        </tbody>
      </table>
      <span className="grid h-12 w-20 place-items-center border bg-muted/40 text-muted-foreground">
        <IconPhoto className="size-4" />
      </span>
      <div className="w-fit border bg-muted/40">
        <Code lines={ORDER.slice(0, 2)} />
      </div>
    </div>
  )
  return <BeforeAfter before={page(false)} after={page(true)} />
}

/** A note in live preview, its image link as written or drawn as the image. */
function LiveImageNote({ drawn = false }: { drawn?: boolean }) {
  return (
    <div className="grid content-start gap-2 p-3 font-mono">
      <span className="font-semibold">Trip</span>
      <span>The view from the top:</span>
      {drawn ? (
        <span className="flex aspect-video items-center justify-center border bg-muted/40 text-muted-foreground">
          <IconPhoto className="size-6" stroke={1.5} />
        </span>
      ) : (
        <span className="break-all">
          <Syn k="comment">![](attachements/img/view.png)</Syn>
        </span>
      )}
    </div>
  )
}

function LiveImages() {
  return (
    <BeforeAfter before={<LiveImageNote />} after={<LiveImageNote drawn />} />
  )
}

/** A note in live preview, another note's embed as written or drawn as its text. */
function LiveNoteEmbed({ drawn = false }: { drawn?: boolean }) {
  return (
    <div className="grid content-start gap-2 p-3 font-mono">
      <span className="font-semibold">Trip</span>
      <span>Before leaving:</span>
      {drawn ? (
        <span className="grid gap-1 border-l-2 pl-3 font-sans">
          <span className="text-muted-foreground">Packing list</span>
          <span>• Passport</span>
          <span>• Charger</span>
        </span>
      ) : (
        <Syn k="comment">![[Packing list]]</Syn>
      )}
    </div>
  )
}

function HeadingLevels() {
  const lines = (levels: boolean) => {
    const level = (label?: string) =>
      levels && (
        <span className="inline-block w-6 pr-1.5 text-right align-middle text-[9px] text-muted-foreground">
          {label}
        </span>
      )
    const heading = (label: string, size: string, text: string) => (
      <>
        {level(label)}
        <span
          className={cn('leading-none font-semibold text-foreground', size)}
        >
          {text}
        </span>
      </>
    )
    return [
      heading('H1', 'text-[1.5em]', 'Release'),
      <>{level()}Ships today</>,
      heading('H2', 'text-[1.3em]', 'Setup'),
      heading('H3', 'text-[1.15em]', 'Install'),
      <>{level()}Run the script</>,
    ]
  }
  return (
    <BeforeAfter
      before={<Code format={(text) => text} lines={lines(false)} />}
      after={<Code format={(text) => text} lines={lines(true)} />}
    />
  )
}

function InlineHeadingLevels() {
  const lines = (levels: boolean) => {
    const heading = (label: string, size: string, text: string) => (
      <>
        {levels && (
          <span className="mr-1.5 align-middle text-[9px] text-muted-foreground">
            {label}
          </span>
        )}
        <span
          className={cn('leading-none font-semibold text-foreground', size)}
        >
          {text}
        </span>
      </>
    )
    return [
      heading('H1', 'text-[1.5em]', 'Release'),
      'Ships today',
      heading('H2', 'text-[1.3em]', 'Setup'),
      heading('H3', 'text-[1.15em]', 'Install'),
      'Run the script',
    ]
  }
  return (
    <BeforeAfter
      before={<Code format={(text) => text} lines={lines(false)} />}
      after={<Code format={(text) => text} lines={lines(true)} />}
    />
  )
}

function LiveNoteEmbeds() {
  return (
    <BeforeAfter before={<LiveNoteEmbed />} after={<LiveNoteEmbed drawn />} />
  )
}

/** A clicked image in live preview: its Markdown before it, or under it with a handle that resizes it. */
function LiveImageClicked({ resizable = false }: { resizable?: boolean }) {
  const image = (
    <span
      className={cn(
        'relative flex aspect-video items-center justify-center border bg-muted/40 text-muted-foreground',
        resizable ? 'w-2/3 outline-2 outline-offset-2 outline-ring' : 'w-1/2',
      )}
    >
      <IconPhoto className="size-6" stroke={1.5} />
      {resizable && (
        <span className="absolute -right-1.5 -bottom-1.5 size-2.5 border border-foreground bg-background" />
      )}
    </span>
  )
  const source = (
    <Syn k="comment">
      {resizable ? '![view|240](view.png)' : '![view](view.png)'}
    </Syn>
  )
  return (
    <div className="grid content-start gap-2 p-3 font-mono">
      <span className="font-semibold">Trip</span>
      {resizable ? (
        <span className="grid gap-1">
          {image}
          <span>{source}</span>
        </span>
      ) : (
        <span className="flex items-end gap-1">
          <span className="shrink-0">{source}</span>
          {image}
        </span>
      )}
    </div>
  )
}

function ResizableLiveImages() {
  return (
    <BeforeAfter
      before={<LiveImageClicked />}
      after={<LiveImageClicked resizable />}
    />
  )
}

/**
 * Since 1.49.0 the explorer is a sidebar on the left, the panes share one
 * rounded sheet, tabs are pills and the bottom bar keeps the file's controls.
 */
function ShellRedesign() {
  const row =
    'flex items-center gap-1.5 rounded-md px-1.5 py-1 [&_svg]:size-3.5 [&_svg]:shrink-0'
  const files = (active: string) => (
    <>
      <div className={cn(row, 'font-medium text-foreground')}>
        <IconBrowser />
        {m.explorer_browser()}
      </div>
      <div className={cn(row, active)}>
        <IconFileCode />
        <span className="truncate">order.xml</span>
      </div>
      <div className={row}>
        <IconJson />
        <span className="truncate">rates.json</span>
      </div>
    </>
  )
  return (
    <BeforeAfter
      before={
        <div className="flex h-full">
          <div className="flex min-w-0 flex-1 flex-col">
            <SheetTabs end={<IconDots />}>
              <SheetTab name="order.xml" color={BLUE} active />
              <SheetTab name="rates.json" color={BLUE} />
            </SheetTabs>
            <Code lines={ORDER} className="flex-1" />
            <StatusBar>
              <IconWand className="size-3.5" />
              <span className="flex-1 text-foreground">
                {m.action_format()}
              </span>
              <IconTextWrap className="size-3.5" />
              <span className="font-mono text-[10px]">
                {m.app_version({ version: '1.48.0' })}
              </span>
            </StatusBar>
          </div>
          <div className="w-28 shrink-0 border-l">
            <div className="flex h-8 items-center border-b px-2 font-medium">
              {m.explorer_title()}
            </div>
            <div className="p-1 text-muted-foreground">
              {files('rounded-none bg-muted text-foreground')}
            </div>
          </div>
        </div>
      }
      after={
        <div className="flex h-full bg-sidebar">
          <div className="flex w-28 shrink-0 flex-col p-1.5">
            <div className="flex h-7 items-center gap-1.5 px-1 font-semibold">
              <Logo className="size-4" />
              {site.name}
            </div>
            <div className="text-muted-foreground">
              {files('bg-sidebar-accent text-foreground')}
            </div>
            <div className="mt-auto flex items-center px-1.5 pt-2 text-muted-foreground">
              <IconTextWrap className="size-3.5" />
              <span className="ml-auto font-mono text-[10px]">
                {m.app_version({ version: '1.49.0' })}
              </span>
            </div>
          </div>
          <div className="m-1.5 ml-0 flex min-w-0 flex-1 flex-col overflow-hidden rounded-lg border bg-background">
            <PillTabs end={<IconDots />}>
              <PillTab name="order.xml" color={BLUE} active />
              <PillTab name="rates.json" color={BLUE} />
            </PillTabs>
            <Code lines={ORDER} className="flex-1" />
            <StatusBar>
              <span className="flex-1" />
              <IconWand className="size-3.5" />
              <span className="text-foreground">{m.action_format()}</span>
            </StatusBar>
          </div>
        </div>
      }
    />
  )
}

/**
 * Since 2.12.0 each file is its own sheet, a clasp between two holds what they
 * share, and a file's name opens the card of everything to do with it.
 */
function FileSheets() {
  const body = 'border bg-background [&_pre]:h-64'
  const header =
    'relative z-10 flex h-8 min-w-0 flex-1 items-center rounded-t-lg border border-b-0 bg-background px-1'
  const name = (file: string, open?: boolean) => (
    <span
      className={cn(
        'flex h-6 min-w-0 items-center gap-1.5 rounded-md px-2 text-[11px] font-medium',
        open && 'bg-muted',
      )}
    >
      <IconFileCode className="size-3.5 shrink-0 text-(--hl-amber)" />
      <span className="truncate">{file}</span>
      <IconChevronDown className="size-3 shrink-0 text-muted-foreground" />
    </span>
  )
  const tiles = [
    { icon: <IconWand />, label: m.action_format() },
    { icon: <IconCopy />, label: m.card_copy() },
    { icon: <IconShare />, label: m.card_share() },
    { icon: <IconDownload />, label: m.file_download() },
  ]
  const actions = [
    { icon: <IconGitCompare />, label: m.compare_with() },
    { icon: <IconLayoutColumns />, label: m.card_place() },
  ]
  return (
    <Figure>
      <Shot className="bg-sidebar p-2">
        <div className="flex">
          <div className={cn(header, 'after:sheet-fillet-right')}>
            {name('order.xml', true)}
          </div>
          <div className="relative w-28 shrink-0">
            <div className="absolute inset-x-1.5 top-0.5 flex h-6 items-center justify-center gap-1.5 rounded-full border bg-background text-[11px] font-medium [&_svg]:size-3.5">
              <IconGitCompare />
              {m.seam_compare()}
              <IconChevronDown className="text-muted-foreground" />
            </div>
          </div>
          <div className={cn(header, 'before:sheet-fillet-left')}>
            {name('order-new.xml')}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className={cn(body, 'rounded-lg rounded-tl-none')}>
            <Code lines={ORDER} />
          </div>
          <div className={cn(body, 'rounded-lg rounded-tr-none')}>
            <Code
              lines={ORDER.map((line) => line.replace('shipped', 'delivered'))}
            />
          </div>
        </div>
        <div className="absolute top-11 left-3 z-20 grid w-64 max-w-[calc(100%-1.5rem)] gap-2 rounded-lg border bg-popover p-2 shadow-md [&_svg]:size-3.5 [&_svg]:shrink-0">
          <span className="flex h-7 items-center gap-1.5 rounded-md border px-2 font-medium">
            <IconFileCode className="text-(--hl-amber)" />
            order.xml
            <span className="ml-auto flex items-center gap-1 font-normal text-muted-foreground">
              XML
              <IconChevronDown />
            </span>
          </span>
          <span className="grid grid-cols-4 gap-1">
            {tiles.map(({ icon, label }) => (
              <span
                key={label}
                className="grid h-11 min-w-0 place-items-center content-center gap-1 rounded-md bg-secondary px-0.5 text-[10px]"
              >
                {icon}
                <span className="max-w-full truncate">{label}</span>
              </span>
            ))}
          </span>
          <span className="flex items-center justify-between px-1 text-muted-foreground">
            {m.card_panel()}
            <Switch size="sm" defaultChecked />
          </span>
          <span className="-mx-2 grid grid-cols-2 border-t px-2 pt-2">
            {actions.map(({ icon, label }) => (
              <span
                key={label}
                className="flex min-w-0 items-center gap-1.5 px-1 [&_svg]:text-muted-foreground"
              >
                {icon}
                <span className="truncate">{label}</span>
              </span>
            ))}
          </span>
          <span className="-mx-2 flex items-center justify-between border-t px-3 pt-2">
            {m.card_close()}
            <span className="text-destructive">{m.explorer_delete_file()}</span>
          </span>
        </div>
      </Shot>
    </Figure>
  )
}

/** Since 1.50.0 the About page leads with a headline and two actions. */
function AboutHero() {
  const copy = (
    <>
      <Bar className="mt-3 w-11/12" />
      <Bar className="mt-1.5 w-4/5" />
      <Bar className="mt-1.5 w-1/2" />
    </>
  )
  const action =
    'inline-flex h-6 items-center rounded-md border px-2 text-[11px] font-medium'
  return (
    <BeforeAfter
      before={
        <div className="p-4">
          <div className="text-base font-semibold tracking-tight">
            {m.about_title()}
          </div>
          {copy}
        </div>
      }
      after={
        <div className="p-4">
          <div className="text-lg leading-6 font-semibold tracking-tighter text-balance">
            {m.about_headline()}
          </div>
          {copy}
          <div className="mt-4 flex gap-1.5">
            <span
              className={cn(
                action,
                'border-primary bg-primary text-primary-foreground',
              )}
            >
              {m.site_open_editor()}
            </span>
            <span className={action}>{m.about_source()}</span>
          </div>
        </div>
      }
    />
  )
}

/** Since 1.51.0 the sidebar sits right of the sheet unless moved back. */
function SidebarRight() {
  const sidebar = (
    <div className="flex w-24 shrink-0 flex-col p-1.5">
      <div className="flex h-7 items-center gap-1.5 px-1 font-semibold">
        <Logo className="size-4" />
        <span className="truncate">{site.name}</span>
      </div>
      <div className="flex items-center gap-1.5 rounded-md bg-sidebar-accent px-1.5 py-1 text-foreground">
        <IconFileCode className="size-3.5 shrink-0" />
        <span className="truncate">order.xml</span>
      </div>
      <div className="mt-auto flex items-center gap-1.5 px-1.5 pt-2 text-muted-foreground">
        <IconTextWrap className="size-3.5" />
        <IconLayoutSidebarRight className="size-3.5" />
      </div>
    </div>
  )
  const sheet = (
    <div className="m-1.5 flex min-w-0 flex-1 flex-col overflow-hidden rounded-lg border bg-background">
      <PillTabs end={<IconDots />}>
        <PillTab name="order.xml" color={BLUE} active />
      </PillTabs>
      <Code lines={ORDER} className="flex-1" />
    </div>
  )
  return (
    <BeforeAfter
      before={
        <div className="flex h-full bg-sidebar [&>div:last-child]:ml-0">
          {sidebar}
          {sheet}
        </div>
      }
      after={
        <div className="flex h-full flex-row-reverse bg-sidebar [&>div:last-child]:mr-0">
          {sidebar}
          {sheet}
        </div>
      }
    />
  )
}

/** Since 1.61.0 formatting can drop line breaks inside tag values. */
/** Since 1.62.0 SOAP envelope tags can hide their xmlns declarations and shorten URLs to an expandable `…`. */
function SoapNamespaces() {
  const chip = (
    <span className="mx-1 inline-flex items-center gap-0.5 rounded-full bg-muted px-1.5 align-[1px] text-[10px] leading-4 text-muted-foreground">
      …
      <IconChevronDown className="size-3" />
    </span>
  )
  return (
    <BeforeAfter
      before={
        <Code
          lines={[
            '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" soap:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">',
            '  <soap:Body>',
            '    <m:Price>12</m:Price>',
            '  </soap:Body>',
            '</soap:Envelope>',
          ]}
        />
      }
      after={
        <Code
          lines={[
            <>
              <Syn k="punct">{'<'}</Syn>
              <Syn k="tag">soap:Envelope</Syn>{' '}
              <Syn k="attr">soap:encodingStyle</Syn>
              <Syn k="punct">=</Syn>
              <Syn k="value">"{chip}"</Syn>
              <Syn k="punct">{'>'}</Syn>
            </>,
            '  <soap:Body>',
            '    <m:Price>12</m:Price>',
            '  </soap:Body>',
            '</soap:Envelope>',
          ]}
        />
      }
    />
  )
}

/** Since 1.63.0 formatting strips text around pasted XML and `\"` escapes. */
function UnwrappedXml() {
  return (
    <BeforeAfter
      before={<Code lines={['log " <a x=\\"1\\"><b>hi</b></a>" end"']} />}
      after={<Code lines={['<a x="1">', '  <b>hi</b>', '</a>']} />}
    />
  )
}

/** Formatting valid XML keeps the escaped quotes in its values. */
function KeptEscapedQuotes() {
  return (
    <BeforeAfter
      before={
        <Code
          lines={['<a>', '  <json>{"say": ""hi""}</json>', '</a>']}
          marks={{ 1: 'remove' }}
        />
      }
      after={
        <Code
          lines={['<a>', '  <json>{"say": "\\"hi\\""}</json>', '</a>']}
          marks={{ 1: 'add' }}
        />
      }
    />
  )
}

/** Disk refreshes keep edits typed while the file is being read. */
function SafeDiskRefresh() {
  const pane = (kept: boolean) => (
    <>
      <PillTabs>
        <PillTab name="order.xml" active />
      </PillTabs>
      <Code
        lines={[
          '<order>',
          `  <status>${kept ? 'ready' : 'pending'}</status>`,
          '</order>',
        ]}
        marks={{ 1: kept ? 'add' : 'remove' }}
      />
      <StatusBar>
        {kept && <IconAlertTriangle className="size-3.5 shrink-0" />}
        <span className="truncate">
          {kept
            ? m.disk_changed({ name: 'order.xml' })
            : m.saved_to_disk({ name: 'order.xml' })}
        </span>
      </StatusBar>
    </>
  )
  return <BeforeAfter before={pane(false)} after={pane(true)} />
}

function JoinedValues() {
  return (
    <BeforeAfter
      before={
        <Code
          lines={['<label>', '  <tab>', 'fddadwad', '  </tab>', '</label>']}
        />
      }
      after={<Code lines={['<label>', '  <tab>fddadwad</tab>', '</label>']} />}
    />
  )
}

/** Since 1.59.0 every setting sits in the Settings popover, with a General tab for theme, wrap, font and sidebar side. */
function SettingsInOnePlace() {
  const icon = 'size-3.5 shrink-0 text-muted-foreground'
  const footer = (rest: ReactNode) => (
    <div className="flex items-center gap-1.5 bg-sidebar px-2 py-1.5">
      <IconArchive className={icon} />
      {rest}
      <span className="ml-auto font-mono text-[10px] text-muted-foreground">
        v1.58
      </span>
    </div>
  )
  const row = (label: string, on: boolean) => (
    <div className="flex items-center justify-between px-2 py-1">
      {label}
      <span
        className={cn(
          'flex h-3 w-5 rounded-full p-0.5',
          on ? 'justify-end bg-foreground' : 'bg-muted-foreground/30',
        )}
      >
        <span className="size-2 rounded-full bg-background" />
      </span>
    </div>
  )
  return (
    <BeforeAfter
      className="h-40"
      before={
        <div className="flex h-full flex-col justify-end">
          {footer(
            <>
              <IconTextWrap className={icon} />
              <IconLayoutSidebarRight className={icon} />
              <IconTypography className={icon} />
              <IconMoon className={icon} />
            </>,
          )}
        </div>
      }
      after={
        <div className="flex h-full flex-col justify-end gap-1 p-1.5">
          <div className="w-44 self-end rounded-lg border bg-popover text-[10px]">
            <div className="flex gap-2 border-b px-2 py-1 text-muted-foreground">
              <span className="text-foreground">{m.settings_general()}</span>
              <span>{m.action_format()}</span>
              <span>{m.profiles_title()}</span>
            </div>
            {row(m.settings_dark_theme(), false)}
            {row(m.settings_word_wrap(), true)}
            {row(m.settings_sidebar_right(), true)}
          </div>
          <span className="flex items-center gap-1 self-end rounded-md px-1.5 py-0.5 text-[10px]">
            <IconAdjustmentsHorizontal className="size-3" />
            {m.editor_settings()}
          </span>
        </div>
      }
    />
  )
}

/**
 * Since 1.60.0 settings open as a tab beside the files, with the sections
 * down the side, instead of a popover at the bottom right.
 */
/**
 * Since 1.66.0 the settings tab reads as a page of its own: a grey page with a
 * title, sections on cards, and fields in the interface's font.
 */
function SettingsPageLook() {
  const page = (after: boolean) => (
    <div
      className={cn(
        'flex h-full flex-col gap-1.5 p-2.5 text-[10px]',
        after && 'bg-muted dark:bg-transparent',
      )}
    >
      {after && (
        <div className="text-sm font-semibold tracking-tight">
          {m.editor_settings()}
        </div>
      )}
      <div className="font-semibold">{m.variables_tab()}</div>
      <div
        className={cn(
          'flex flex-col gap-1 rounded-md border p-1.5',
          after && 'bg-card shadow-xs',
        )}
      >
        {[
          ['userId', '42'],
          ['token', 'abc-123'],
        ].map(([name, value]) => (
          <div key={name} className="flex items-center gap-1.5">
            <span className={cn('w-10 truncate', !after && 'font-mono')}>
              {name}
            </span>
            <span
              className={cn(
                'flex-1 truncate rounded border px-1 py-0.5',
                !after && 'font-mono',
              )}
            >
              {value}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
  return (
    <BeforeAfter className="h-36" before={page(false)} after={page(true)} />
  )
}

function SettingsAsTab() {
  const row = (label: string, on: boolean) => (
    <div className="flex items-center justify-between px-2 py-1">
      {label}
      <span
        className={cn(
          'flex h-3 w-5 rounded-full p-0.5',
          on ? 'justify-end bg-foreground' : 'bg-muted-foreground/30',
        )}
      >
        <span className="size-2 rounded-full bg-background" />
      </span>
    </div>
  )
  const rows = (
    <>
      {row(m.settings_dark_theme(), false)}
      {row(m.settings_word_wrap(), true)}
      {row(m.settings_sidebar_right(), true)}
    </>
  )
  return (
    <BeforeAfter
      className="h-44"
      before={
        <div className="flex h-full flex-col justify-end gap-1 p-1.5">
          <div className="w-44 self-end rounded-lg border bg-popover text-[10px]">
            <div className="flex gap-2 border-b px-2 py-1 text-muted-foreground">
              <span className="text-foreground">{m.settings_general()}</span>
              <span>{m.action_format()}</span>
              <span>{m.profiles_title()}</span>
            </div>
            {rows}
          </div>
          <span className="flex items-center gap-1 self-end rounded-md px-1.5 py-0.5 text-[10px]">
            <IconAdjustmentsHorizontal className="size-3" />
            {m.editor_settings()}
          </span>
        </div>
      }
      after={
        <div className="flex h-full flex-col">
          <PillTabs>
            <PillTab name="invoice.xml" />
            <PillTab name={m.editor_settings()} active />
            <NewTab />
          </PillTabs>
          <div className="flex gap-3 p-2 text-[10px]">
            <div className="flex w-16 shrink-0 flex-col gap-0.5">
              {[
                m.settings_general(),
                m.action_format(),
                m.defaults_tab(),
                m.variables_tab(),
                m.profiles_title(),
              ].map((label, i) => (
                <span
                  key={label}
                  className={cn(
                    'truncate rounded-md px-1.5 py-0.5',
                    i === 0 ? 'bg-muted font-medium' : 'text-muted-foreground',
                  )}
                >
                  {label}
                </span>
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-1 font-semibold">{m.settings_general()}</div>
              <div className="rounded-md border">{rows}</div>
            </div>
          </div>
        </div>
      }
    />
  )
}

/**
 * Since 1.58.0 the editor's text is bigger and fuller, Markdown wraps, and the
 * text size can be picked.
 */
function BiggerEditorText() {
  const note = (after: boolean) => (
    <Code
      wrap={after}
      format={(line) => line}
      className={cn(after && 'text-[12px] leading-[22px] subpixel-antialiased')}
      lines={[
        <span key="title" className="font-semibold">
          <span className="text-(--syntax-meta)"># </span>Release notes
        </span>,
        'We shipped the new sidebar and fixed bugs.',
        <span key="quote" className="italic">
          <span className="text-(--syntax-meta)">&gt; </span>Staging first.
        </span>,
      ]}
    />
  )
  return (
    <>
      <BeforeAfter className="h-28" before={note(false)} after={note(true)} />
      <Shot label={m.code_font()} className="flex items-center gap-6 p-3">
        <div className="w-28 shrink-0 rounded-lg border bg-popover py-1 shadow-md">
          <div className="px-2 py-1.5 font-medium text-muted-foreground">
            {m.code_size()}
          </div>
          {codeSizes.map((size) => (
            <MenuItem key={size} checked={size === 16}>
              <span className="tabular-nums">{m.code_size_px({ size })}</span>
            </MenuItem>
          ))}
        </div>
        <p className="grid font-mono text-[16px] leading-relaxed subpixel-antialiased">
          <span>
            <span className="text-(--sql-keyword)">const</span> env{' '}
            <span className="text-(--sql-operator)">=</span>{' '}
            <span className="text-(--sql-string)">'staging'</span>
          </span>
          <span>
            <span className="text-(--sql-function)">deploy</span>(env)
          </span>
        </p>
      </Shot>
    </>
  )
}

/**
 * Since 1.57.0 a Markdown file's code and quotes keep the text's contrast, and
 * code colours, markup and line numbers are easier to read.
 */
function ReadableMarkdown() {
  const note = (faint: boolean) => {
    const mark = (text: string) => (
      <span className="text-(--syntax-meta)">{text}</span>
    )
    const tone = (role: string, text: string) => (
      <span
        style={{
          color: `var(--sql-${role})`,
          fontStyle: role === 'comment' ? 'italic' : undefined,
        }}
      >
        {text}
      </span>
    )
    const dim = faint ? 'text-muted-foreground' : 'text-foreground'
    return (
      <div className={cn(faint && 'syntax-faint')}>
        <Code
          format={(line) => line}
          marks={{ 3: 'code', 4: 'code', 5: 'code', 6: 'code' }}
          lines={[
            <Fragment key="title">
              {mark('# ')}
              <span className="font-semibold">Deploy</span>
            </Fragment>,
            'Ship once the checks pass.',
            <span key="quote" className={cn('italic', dim)}>
              {mark('> ')}Staging first.
            </span>,
            mark('```ts'),
            <span key="const" className={dim}>
              {tone('keyword', 'const')} env {tone('operator', '=')}{' '}
              {tone('string', "'prod'")}
            </span>,
            <span key="call" className={dim}>
              {tone('function', 'deploy')}(env) {tone('comment', '// go')}
            </span>,
            mark('```'),
          ]}
        />
      </div>
    )
  }
  return <BeforeAfter before={note(true)} after={note(false)} />
}

/** Since 1.56.0 the sidebar toggle sits at the screen edge, so it stays put. */
function ToggleAtEdge() {
  const row = (atEdge: boolean) => (
    <div className="flex h-full flex-row-reverse bg-sidebar">
      <div className="flex w-48 flex-col gap-1.5 p-1.5">
        <div className="flex items-center gap-1.5">
          {!atEdge && (
            <IconLayoutSidebarRight className="size-3.5 shrink-0 text-muted-foreground" />
          )}
          <div className="flex min-w-0 flex-1 items-center gap-1 rounded-md border bg-background px-1.5 py-1 text-muted-foreground">
            <IconSearch className="size-3 shrink-0" />
            <span className="truncate">{m.explorer_search()}</span>
          </div>
          <span className="flex size-6 shrink-0 items-center justify-center rounded-md border bg-background">
            <IconPlus className="size-3" />
          </span>
          {atEdge && (
            <IconLayoutSidebarRight className="size-3.5 shrink-0 text-foreground" />
          )}
        </div>
        <div className="flex items-center gap-1.5 rounded-md bg-sidebar-accent px-1.5 py-1 text-foreground">
          <IconFileCode className="size-3.5 shrink-0" />
          <span className="truncate">order.xml</span>
        </div>
      </div>
      <div className="my-1.5 ml-1.5 min-w-0 flex-1 rounded-lg border bg-background" />
    </div>
  )
  return <BeforeAfter className="h-24" before={row(false)} after={row(true)} />
}

/** Since 1.55.0 the sidebar drops its logo and name; the toggle sits by search. */
function NoSidebarLogo() {
  const file = (
    <div className="flex items-center gap-1.5 rounded-md bg-sidebar-accent px-1.5 py-1 text-foreground">
      <IconFileCode className="size-3.5 shrink-0" />
      <span className="truncate">order.xml</span>
    </div>
  )
  const search = (
    <div className="flex min-w-0 flex-1 items-center gap-1 rounded-md border bg-background px-1.5 py-1 text-muted-foreground">
      <IconSearch className="size-3 shrink-0" />
      <span className="truncate">{m.explorer_search()}</span>
    </div>
  )
  const plus = (
    <span className="flex size-6 shrink-0 items-center justify-center rounded-md border bg-background">
      <IconPlus className="size-3" />
    </span>
  )
  const toggle = (
    <IconLayoutSidebar className="size-3.5 shrink-0 text-muted-foreground" />
  )
  return (
    <BeforeAfter
      className="h-32"
      before={
        <div className="flex h-full w-48 flex-col gap-1.5 bg-sidebar p-1.5">
          <div className="flex h-6 items-center gap-1.5 px-1 font-semibold">
            <Logo className="size-4" />
            <span className="flex-1 truncate">{site.name}</span>
            {toggle}
          </div>
          <div className="flex items-center gap-1">
            {search}
            {plus}
          </div>
          {file}
        </div>
      }
      after={
        <div className="flex h-full w-48 flex-col gap-1.5 bg-sidebar p-1.5">
          <div className="flex items-center gap-1.5">
            {toggle}
            {search}
            {plus}
          </div>
          {file}
        </div>
      }
    />
  )
}

/** Since 1.54.0 the sidebar's edge drags to widen it, or below its width to collapse it. */
function ResizableSidebar() {
  const shell = (wide: boolean) => (
    <div className="flex h-full bg-sidebar">
      <div
        className={cn('flex shrink-0 flex-col p-1.5', wide ? 'w-36' : 'w-24')}
      >
        <div className="flex h-7 items-center gap-1.5 px-1 font-semibold">
          <Logo className="size-4" />
          <span className="truncate">{site.name}</span>
        </div>
        <div className="flex items-center gap-1.5 rounded-md bg-sidebar-accent px-1.5 py-1 text-foreground">
          <IconFileCode className="size-3.5 shrink-0" />
          <span className="truncate">purchase-order.xml</span>
        </div>
      </div>
      <div className="relative w-0">
        {wide && (
          <div className="absolute inset-y-2 -left-px w-0.5 rounded-full bg-sidebar-border" />
        )}
      </div>
      <div className="my-1.5 mr-1.5 flex min-w-0 flex-1 flex-col overflow-hidden rounded-lg border bg-background">
        <PillTabs end={<IconDots />}>
          <PillTab name="purchase-order.xml" color={BLUE} active />
        </PillTabs>
        <Code lines={ORDER} className="flex-1" />
      </div>
    </div>
  )
  return <BeforeAfter before={shell(false)} after={shell(true)} />
}

/** Since 1.53.0 a file's menu hides every file of its type, per profile. */
function HideFileType() {
  const row =
    'flex items-center gap-1.5 rounded-md px-1.5 py-1 [&_svg]:size-3.5 [&_svg]:shrink-0'
  const files: Array<[string, string]> = [
    ['order.xml', AMBER],
    ['order.xsd', PURPLE],
    ['rates.json', AMBER],
  ]
  return (
    <Shot className="h-36">
      <div className="w-40 bg-sidebar p-1.5 text-muted-foreground">
        {files.map(([name, color]) => (
          <div
            key={name}
            className={cn(
              row,
              name === 'order.xsd' && 'bg-sidebar-accent text-foreground',
            )}
          >
            <span className="contents" style={{ color }}>
              {name.endsWith('.json') ? <IconBraces /> : <IconFileCode />}
            </span>
            <span className="truncate">{name}</span>
          </div>
        ))}
      </div>
      <div className="absolute top-9 left-24 w-44 rounded-lg border bg-popover py-1 shadow-md">
        <MenuItem>{m.file_rename()}</MenuItem>
        <MenuItem>{m.explorer_duplicate()}</MenuItem>
        <div className="bg-muted">
          <MenuItem>{m.explorer_hide_type({ type: 'xsd' })}</MenuItem>
        </div>
        <MenuItem>{m.explorer_download()}</MenuItem>
      </div>
    </Shot>
  )
}

/** Since 1.52.0 each file type has its own coloured icon, as editor icon themes. */
function ColoredFileIcons() {
  const row =
    'flex items-center gap-1.5 rounded-md px-1.5 py-1 [&_svg]:size-3.5 [&_svg]:shrink-0'
  const entries: Array<
    [ComponentType<{ className?: string }>, string, string]
  > = [
    [IconFileCode, 'order.xml', AMBER],
    [IconSchema, 'order.xsd', PURPLE],
    [IconBraces, 'rates.json', AMBER],
    [IconDatabase, 'report.sql', 'var(--hl-pink)'],
    [IconBarcode, 'label.zpl', 'var(--hl-red)'],
    [IconInfoCircle, 'README.md', BLUE],
    [IconBrandNpm, 'package.json', 'var(--hl-red)'],
    [IconFileText, 'notes.txt', ''],
  ]
  const list = (colored: boolean) => (
    <div className="bg-sidebar p-1.5 text-muted-foreground">
      {entries.map(([Glyph, name, color]) => (
        <div key={name} className={row}>
          <span
            className="contents"
            style={colored && color ? { color } : undefined}
          >
            <Glyph />
          </span>
          <span className="truncate">{name}</span>
        </div>
      ))}
    </div>
  )
  return <BeforeAfter before={list(false)} after={list(true)} />
}

/**
 * Since 1.65.0 panes sit in rows and columns, each with a grip to drag it by
 * and its own close button, and the side panel has a bar to move or close it.
 */
function MovablePanes() {
  const tabs = (name: string, color: string, grip: boolean, close: boolean) => (
    <PillTabs
      end={
        <>
          <IconDots />
          {close && <IconX />}
        </>
      }
    >
      {grip && (
        <IconGripVertical className="-mx-1 size-3 shrink-0 text-muted-foreground" />
      )}
      <PillTab name={name} color={color} active />
    </PillTabs>
  )
  const before = (
    <div className="grid grid-cols-2 divide-x">
      <div className="min-w-0">
        {tabs('in.xml', BLUE, false, false)}
        <Code lines={['<order>', '  <id>7</id>', '</order>']} />
      </div>
      <div className="min-w-0">
        {tabs('out.xml', PURPLE, false, true)}
        <Code lines={['<label>', '  <id>7</id>', '</label>']} />
      </div>
    </div>
  )
  const after = (
    <div className="grid grid-cols-2 divide-x">
      <div className="min-w-0">
        {tabs('in.xml', BLUE, true, true)}
        <Code lines={['<order>', '  <id>7</id>', '</order>']} />
        <div className="flex h-7 items-center gap-1.5 border-y px-2 text-[11px] text-muted-foreground [&_svg]:size-3.5">
          <span className="flex-1 font-medium">{m.panel_structure()}</span>
          <IconLayoutBottombar />
          <IconX />
        </div>
        <div className="px-2 py-1.5 font-mono text-[11px] leading-5">
          <div>
            <Syn k="tag">id</Syn> 7
          </div>
        </div>
      </div>
      <div className="grid min-w-0 grid-rows-2 divide-y">
        <div className="min-w-0">
          {tabs('out.xml', PURPLE, true, true)}
          <Code lines={['<label>', '  <id>7</id>']} />
        </div>
        <div className="relative min-w-0">
          {tabs('log.md', GREEN, true, true)}
          <Code lines={['# Notes']} format={(line) => line} />
          <div className="absolute inset-x-1 top-9 bottom-1 rounded-md border border-ring bg-ring/15" />
        </div>
      </div>
    </div>
  )
  return <BeforeAfter before={before} after={after} />
}

function SearchExample({
  all = false,
  searching = false,
  filtered = false,
}: {
  all?: boolean
  searching?: boolean
  filtered?: boolean
}) {
  return (
    <>
      {filtered ? (
        <SearchFilters />
      ) : (
        <div className="flex items-center justify-between px-3 pt-2 font-medium">
          {all ? m.find_in_files() : m.find_open_files()}
          <IconLetterCase className="size-4" />
        </div>
      )}
      <div className="flex items-center gap-2 border-b px-3 py-2 font-mono">
        <IconSearch className="size-4 text-muted-foreground" />
        4821
      </div>
      {searching && (
        <p className="px-4 py-6 text-center text-muted-foreground">
          {m.find_searching()}
        </p>
      )}
      {!searching &&
        [
          ['order.xml', 2, '<order id="', '">'],
          ['receipt.json', 7, '  "orderId": ', ','],
          ...(all ? [['Invoices/2026/ledger.txt', 3, 'Order ', '']] : []),
        ].map(([name, line, before, after]) => (
          <div key={name} className="px-3 py-2">
            <div className="mb-1.5 font-medium text-muted-foreground">
              {name}
            </div>
            <div className="flex items-center gap-3 font-mono">
              <span className="text-muted-foreground">{line}</span>
              <span className="whitespace-pre">
                {before}
                <mark className="search-hit">4821</mark>
                {after}
              </span>
            </div>
          </div>
        ))}
      <StatusBar>
        <Kbd>↵</Kbd>
        {m.notice_go_to()}
      </StatusBar>
    </>
  )
}

/** The search of 2.21: every match in the sidebar, and the bar over the file. */
function EveryMatch() {
  const options = (
    <span className="ml-auto flex gap-1.5 text-muted-foreground [&_svg]:size-3.5">
      <IconLetterCase />
      <IconRegex />
    </span>
  )
  const files = [
    {
      name: 'order.xml',
      count: 214,
      lines: [
        [2, '<order id="', '">'],
        [9, '<ref>', '</ref>'],
        [31, '<note>See ', '</note>'],
      ],
    },
    {
      name: 'receipt.json',
      count: 37,
      lines: [
        [7, '"orderId": ', ','],
        [12, '"parent": ', ','],
      ],
    },
  ] as const
  return (
    <>
      <div className="grid gap-1.5 border-b p-2">
        <div className="flex h-7 items-center gap-2 rounded-md bg-foreground/5 px-2 font-mono">
          <IconSearch className="size-3.5 text-muted-foreground" />
          4821
          {options}
        </div>
        <div className="grid grid-cols-3 rounded-md bg-foreground/5 p-0.5 text-center text-muted-foreground">
          <span className="py-0.5">{m.find_this_file()}</span>
          <span className="py-0.5">{m.palette_files()}</span>
          <span className="rounded-sm bg-background py-0.5 text-foreground shadow-xs">
            {m.find_all()}
          </span>
        </div>
      </div>
      <p className="px-3 pt-2 text-muted-foreground">
        {m.find_total({ count: '251', files: '2' })}
      </p>
      {files.map(({ name, count, lines }) => (
        <div key={name} className="px-3 py-1.5">
          <div className="mb-1 flex items-center gap-1.5 font-medium">
            <IconChevronDown className="size-3.5 text-muted-foreground" />
            {name}
            <span className="ml-auto rounded-full bg-foreground/7 px-1.5 font-normal text-muted-foreground">
              {count}
            </span>
          </div>
          {lines.map(([line, before, after]) => (
            <div
              key={line}
              className="flex gap-2 py-0.5 font-mono text-muted-foreground"
            >
              <span className="w-6 shrink-0 text-right">{line}</span>
              <span className="truncate whitespace-pre">
                {before}
                <mark className="search-hit text-foreground">4821</mark>
                {after}
              </span>
            </div>
          ))}
        </div>
      ))}
    </>
  )
}

/** The top of the privacy page of 2.27. */
function PrivacyPage() {
  const sections = [
    [m.privacy_files_title(), m.privacy_files_body()],
    [m.privacy_labels_title(), m.privacy_labels_body()],
    [m.privacy_share_title(), m.privacy_share_body()],
  ]
  return (
    <div className="p-5">
      <p className="text-xl font-semibold tracking-tighter">
        {m.privacy_title()}
      </p>
      <div className="mt-4 border-t">
        {sections.map(([title, body]) => (
          <div
            key={title}
            className="grid gap-1 border-b py-3 sm:grid-cols-[11rem_1fr] sm:gap-6"
          >
            <span className="font-medium">{title}</span>
            <span className="line-clamp-2 leading-5 text-muted-foreground">
              {body}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** The History list of 2.25: each step, the one the file is at, and those left behind. */
function HistoryList() {
  const steps = [
    [IconCursorText, m.step_typed(), 'express', '2:41 PM', 'here'],
    [IconCursorText, m.step_typed(), 'standard', '2:39 PM', 'replaced'],
    [IconWand, m.step_formatted(), '', '2:38 PM', 'done'],
    [IconPin, m.step_pin_added(), 'customer', '2:36 PM', 'done'],
    [IconClipboard, m.step_pasted(), '<order id="4821">', '2:35 PM', 'done'],
  ] as const
  return (
    <div className="grid sm:grid-cols-[15rem_1fr] sm:divide-x">
      <div className="bg-sidebar p-1.5 max-sm:border-b">
        {steps.map(([Glyph, title, detail, time, state]) => (
          <div
            key={time}
            className={cn(
              'flex items-center gap-2 rounded-md px-2 py-1',
              state === 'here' && 'bg-brand/10 dark:bg-brand/16',
            )}
          >
            <Glyph className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span
                className={cn(
                  'flex gap-1.5',
                  state === 'replaced' && 'text-muted-foreground',
                )}
              >
                <span className="shrink-0 font-medium">{title}</span>
                <span className="truncate font-mono">{detail}</span>
              </span>
              <span className="flex justify-between text-[11px] text-muted-foreground">
                <span>
                  {state === 'replaced' && `${m.history_aside()} · `}
                  {title !== m.step_pin_added() && 'order.xml'}
                </span>
                {time}
              </span>
            </span>
          </div>
        ))}
        <div className="flex items-center gap-2 px-2 py-1.5 font-medium">
          <IconFlag className="size-3.5 text-muted-foreground" />
          {m.history_start()}
        </div>
      </div>
      <Code
        lines={[
          '<order id="4821">',
          '  <customer>Maya Chen</customer>',
          '  <shipping>express</shipping>',
          '</order>',
        ]}
        marks={{ 2: 'active' }}
      />
    </div>
  )
}

/** The find bar over a file, with or without its matches listed beside it. */
function FindWithList({ list = false }: { list?: boolean }) {
  const lines = [2, 6, 10, 14, 18]
  return (
    <div className="flex min-h-44">
      {list && (
        <div className="w-2/5 shrink-0 border-r bg-muted/40 py-2 font-mono text-[11px] text-muted-foreground">
          <p className="px-2.5 pb-1.5 font-sans">
            {m.search_count({ count: '24' })}
          </p>
          {lines.map((line) => (
            <div key={line} className="flex gap-2 px-2.5 py-0.5">
              <span className="w-4 shrink-0 text-right">{line}</span>
              <span className="truncate">
                {'<'}
                <mark className="search-hit text-foreground">order</mark>
                {' id="'}
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 border-b bg-muted/40 p-1.5">
          <span className="min-w-0 flex-1 truncate rounded-md border bg-background px-2 py-0.5 font-mono">
            order
          </span>
          <span className="shrink-0 text-muted-foreground">
            {m.search_position({ current: '1', total: '24' })}
          </span>
        </div>
        <Code lines={ORDER} />
      </div>
    </div>
  )
}

function FindInOpenFiles() {
  return (
    <Shot className="mx-auto w-full max-w-lg">
      <SearchExample />
    </Shot>
  )
}

function FindInAllFiles() {
  return (
    <BeforeAfter before={<SearchExample />} after={<SearchExample all />} />
  )
}

function SearchTypingPause() {
  return (
    <BeforeAfter
      before={<SearchExample all />}
      after={<SearchExample all searching />}
    />
  )
}

/** The bottom bar's variable style switch, with one option picked. */
function VarStyleOptions({ picked }: { picked: string }) {
  const options = ['{{x}}', '<<x>>', '${x}', m.vars_style_none()]
  return (
    <StatusBar className="border-t-0">
      {m.variables_tab()}
      <span className="ml-1 flex border font-mono text-[10.5px]">
        {options.map((option) => (
          <span
            key={option}
            className={cn(
              'flex h-5 items-center border-l px-1.5 first:border-l-0',
              option === picked && 'bg-foreground text-background',
            )}
          >
            {option}
          </span>
        ))}
      </span>
    </StatusBar>
  )
}

function VarsOff() {
  const line = (vars: boolean) => (
    <div className="font-mono text-[11px]">
      <div className="px-3 py-2">
        {'<host>'}
        <span className={cn(vars && 'var-chip')}>{'{{host}}'}</span>
        {'</host>'}
      </div>
      <VarStyleOptions picked={vars ? '{{x}}' : m.vars_style_none()} />
    </div>
  )
  return <BeforeAfter before={line(true)} after={line(false)} />
}

function GitDiff() {
  const status = (value: string, sign: '+' | '-') => (
    <span>
      {'  '}
      <Syn k="punct">{'<'}</Syn>
      <Syn k="leaf">status</Syn>
      <Syn k="punct">{'>'}</Syn>
      <span
        className={cn(
          'rounded-xs text-foreground',
          sign === '+' ? 'bg-(--hl-green)/35' : 'bg-(--hl-red)/28',
        )}
      >
        {value}
      </span>
      <Syn k="punct">{'</'}</Syn>
      <Syn k="leaf">status</Syn>
      <Syn k="punct">{'>'}</Syn>
    </span>
  )
  const names = (
    <div className="flex h-7 items-center gap-2 border-b px-3 font-mono text-[11px]">
      <span className="h-3 w-0.5 bg-(--hl-red)" />
      orders.xml
      <span className="text-muted-foreground">→</span>
      <span className="h-3 w-0.5 bg-(--hl-green)" />
      orders-v2.xml
    </div>
  )
  const before = (
    <>
      <div className="flex h-8 items-center gap-2 border-b px-3 whitespace-nowrap text-muted-foreground">
        <span className="truncate text-foreground">orders.xml</span>
        <span>↔</span>
        <span className="truncate text-foreground">orders-v2.xml</span>
        <div className="flex-1" />
        <span>{m.compare_changes({ count: 1 })}</span>
      </div>
      <div className="grid grid-cols-2 divide-x">
        <Code
          lines={[ORDER[0], ORDER[1], ORDER[2].replace('shipped', 'pending')]}
          marks={{ 2: 'remove' }}
        />
        <Code lines={[ORDER[0], ORDER[1], ORDER[2]]} marks={{ 2: 'add' }} />
      </div>
    </>
  )
  const after = (
    <>
      <div className="flex h-8 items-center gap-1.5 border-b px-3 font-mono text-[11px]">
        <span className="font-medium text-(--hl-green)">+1</span>
        <span className="font-medium text-(--hl-red)">−1</span>
        <span className="flex gap-px">
          {[
            'bg-(--hl-green)',
            'bg-(--hl-green)',
            'bg-(--hl-red)',
            'bg-(--hl-red)',
            'bg-muted-foreground/25',
          ].map((tone, i) => (
            <span key={i} className={cn('size-2 rounded-[1px]', tone)} />
          ))}
        </span>
        <div className="flex-1" />
        <span className="flex font-sans text-muted-foreground">
          <span className="rounded-md px-2 py-0.5">{m.compare_split()}</span>
          <span className="rounded-md bg-muted px-2 py-0.5 text-foreground">
            {m.compare_unified()}
          </span>
        </span>
      </div>
      {names}
      <DiffLines
        lines={[
          { hunk: '@@ -1,4 +1,4 @@' },
          { sign: ' ', a: 1, b: 1, line: ORDER[0] },
          { sign: ' ', a: 2, b: 2, line: ORDER[1] },
          { sign: '-', a: 3, line: status('pending', '-') },
          { sign: '+', b: 3, line: status('shipped', '+') },
          { sign: ' ', a: 4, b: 4, line: ORDER[3] },
        ]}
      />
    </>
  )
  return <BeforeAfter before={before} after={after} />
}

const NOTE = ['Call the carrier', 'Ship order 4821 on Friday']

function PlainTextNote() {
  return (
    <BeforeAfter
      className="flex flex-col"
      before={
        <>
          <Tabs>
            <Tab name={m.file_untitled()} active />
          </Tabs>
          <Code lines={NOTE} format={(line) => line} />
        </>
      }
      after={
        <>
          <Tabs>
            <Tab name={m.file_untitled_md()} active />
          </Tabs>
          <Code lines={NOTE} format={(line) => line} />
        </>
      }
    />
  )
}

/** A shortcut as key caps, one per key. */
function Keys({ shortcut }: { shortcut: Shortcut }) {
  return (
    <span className="ml-auto flex gap-0.5">
      {shortcutKeys(shortcut).map((key) => (
        <Kbd key={key}>{key}</Kbd>
      ))}
    </span>
  )
}

const KEY_ROWS = [
  { label: () => m.find_in_files(), shortcut: shortcuts.findInFiles },
  { label: () => m.file_new_json(), shortcut: shortcuts.newJsonFile },
  { label: () => m.profile_next(), shortcut: shortcuts.nextProfile },
]

function KeyCaps() {
  return (
    <BeforeAfter
      className="p-1.5"
      before={KEY_ROWS.map((row, i) => (
        <div
          key={row.shortcut.hotkey}
          className="flex items-center gap-2 rounded-md px-2 py-1.5"
        >
          {row.label()}
          {i === 2 ? (
            <Keys shortcut={row.shortcut} />
          ) : (
            <span className="ml-auto tracking-widest text-muted-foreground">
              {shortcutLabel(row.shortcut)}
            </span>
          )}
        </div>
      ))}
      after={KEY_ROWS.map((row) => (
        <div
          key={row.shortcut.hotkey}
          className="flex items-center gap-2 rounded-md px-2 py-1.5"
        >
          {row.label()}
          <Keys shortcut={row.shortcut} />
        </div>
      ))}
    />
  )
}

function ShortcutList() {
  return (
    <Shot className="grid gap-3 p-3 sm:grid-cols-[auto_1fr]">
      <div className="flex items-start gap-0.5 text-muted-foreground">
        <IconArchive className="size-4" />
        <span className="-m-1 rounded-md bg-muted p-1 text-foreground">
          <IconKeyboard className="size-4" />
        </span>
        <IconSettings className="size-4" />
      </div>
      <div className="min-w-0">
        <p className="mb-1 text-sm font-medium">{m.shortcuts_title()}</p>
        <div className="divide-y">
          {[
            { label: m.palette_title(), shortcut: shortcuts.palette },
            { label: m.action_format(), shortcut: shortcuts.format },
            { label: m.shortcuts_tab_next(), shortcut: shortcuts.nextTab },
          ].map((row) => (
            <div key={row.label} className="flex items-center gap-2 py-1.5">
              {row.label}
              <Keys shortcut={row.shortcut} />
            </div>
          ))}
        </div>
      </div>
    </Shot>
  )
}

/** The command menu's prefix page, opened on the last prefix removed. */
function RemovePrefix() {
  return (
    <Shot className="mx-auto w-full max-w-lg">
      <div className="flex items-center gap-2 border-b px-3 py-2 font-mono">
        <IconSearch className="size-4 text-muted-foreground" />
        <span className="bg-primary/15">soap:</span>
      </div>
      <div className="p-1">
        <div className="px-2 py-1.5 text-muted-foreground">
          {m.prefix_heading({ name: 'order.xml' })}
        </div>
        {[
          ['soap', 6],
          ['ns2', 14],
        ].map(([prefix, count], i) => (
          <div
            key={prefix}
            className={cn(
              'flex items-center gap-2 rounded-md px-2 py-1.5',
              i === 0 && 'bg-muted',
            )}
          >
            <IconTagMinus className="size-4 text-muted-foreground" />
            <span className="font-mono">{prefix}:</span>
            <span className="ml-auto text-muted-foreground tabular-nums">
              {m.highlight_matches({ count })}
            </span>
          </div>
        ))}
      </div>
      <StatusBar>
        <Kbd>↵</Kbd>
        {m.prefix_remove()}
      </StatusBar>
    </Shot>
  )
}

function RecoveryScreen() {
  return (
    <BeforeAfter
      className="h-64"
      // What a crash used to leave: nothing at all.
      before={<div className="size-full bg-background" />}
      after={
        <div className="grid gap-2.5 p-3 text-[10px]">
          <div className="grid gap-1">
            <div className="text-sm font-semibold tracking-tight">
              {m.rescue_title_fatal()}
            </div>
            <div className="line-clamp-2 text-muted-foreground">
              {m.rescue_body_fatal()}
            </div>
          </div>
          <div className="truncate rounded-md border bg-muted px-2 py-1.5 font-mono">
            TypeError: Cannot read properties of undefined
          </div>
          {[
            [
              m.rescue_keep_data(),
              m.rescue_download_backup(),
              m.rescue_download_files(),
            ],
            [
              m.rescue_get_help(),
              m.rescue_ask_claude(),
              m.rescue_ask_chatgpt(),
            ],
          ].map(([heading, first, second]) => (
            <div key={heading} className="grid gap-1">
              <div className="font-medium">{heading}</div>
              <div className="flex flex-wrap gap-1">
                <Button
                  size="xs"
                  variant={
                    first === m.rescue_download_backup() ? 'default' : 'outline'
                  }
                >
                  {first}
                </Button>
                <Button size="xs" variant="outline">
                  {second}
                </Button>
              </div>
            </div>
          ))}
        </div>
      }
    />
  )
}

function SameControlsEverywhere() {
  const pane = (after: boolean) => (
    <>
      <PillTabs
        end={
          after ? (
            <>
              <IconDownload />
              <IconDots />
            </>
          ) : (
            <>
              <IconAdjustmentsHorizontal />
              <span className="flex items-center gap-0.5 border px-1.5 text-foreground">
                {m.zpl_download()}
                <IconChevronDown className="size-3" />
              </span>
              <IconDots />
            </>
          )
        }
      >
        <PillTab name="label.zpl" active />
      </PillTabs>
      <div className="px-3 py-2 font-mono text-[11px]">
        {'^FO50,50^FD'}
        <span className={cn(after && 'var-chip')}>{'{{name}}'}</span>
        {'^FS'}
      </div>
      <StatusBar className="h-auto min-h-8 flex-wrap justify-end gap-y-1 py-1.5">
        {after && (
          <>
            <span>{m.status_profile()}</span>
            <span className="size-1.5 rounded-full bg-(--hl-blue)" />
            <span className="text-foreground">{m.profile_default_name()}</span>
            <span className="mx-1 h-3 w-px bg-border" />
            <span className="flex items-center gap-1 text-foreground">
              <IconVariable className="size-3.5" />
              {m.vars_resolve_short()}
              <span className="text-muted-foreground tabular-nums">1</span>
            </span>
            <span className="flex items-center gap-1">
              <IconAdjustmentsHorizontal className="size-3.5" />
              {m.zpl_settings_summary({ width: 4, height: 6, dpi: 203 })}
            </span>
          </>
        )}
        <span className="px-1">{m.zpl_empty_preview_credit()}</span>
      </StatusBar>
    </>
  )
  return <BeforeAfter before={pane(false)} after={pane(true)} />
}

function RestoreAfterErase() {
  return (
    <Shot className="flex h-40 flex-col">
      <div className="grid flex-1 content-start gap-2 p-3">
        <Bar className="w-1/3" />
        <Bar className="w-1/2" />
      </div>
      <StatusBar className="justify-end">
        <span className="truncate px-1.5 text-foreground">
          {m.restore_erased()}
        </span>
        <span className="shrink-0 px-1 text-foreground underline">
          {m.restore_erased_action()}
        </span>
        <IconX className="size-3.5 shrink-0" />
      </StatusBar>
    </Shot>
  )
}

function LabelRenderer({ labelary }: { labelary: boolean }) {
  return (
    <>
      <PillTabs>
        <PillTab name="label.zpl" active />
      </PillTabs>
      <Code lines={['^XA', '^FO50,50^FDOrder 4821^FS', '^XZ']} />
      <StatusBar className="justify-end">
        {!labelary && (
          <>
            <IconLock className="size-3" />
            {m.local_only()}
            <span className="mx-1 h-3 w-px bg-border" />
          </>
        )}
        <IconAdjustmentsHorizontal className="size-3" />
        {m.zpl_settings_summary({ width: 4, height: 6, dpi: 203 })}
        {labelary && (
          <span className="px-1">{m.zpl_empty_preview_credit()}</span>
        )}
      </StatusBar>
    </>
  )
}

function CleanupSwitches({ on }: { on: boolean }) {
  return (
    <div className="grid gap-3 p-3">
      {[
        { label: m.format_on_save(), checked: on },
        { label: m.format_remove_empty_lines(), checked: true },
        { label: m.format_join_lines(), checked: on },
        { label: m.format_trim_vars(), checked: on },
      ].map(({ label, checked }) => (
        <span key={label} className="flex items-center justify-between gap-4">
          {label}
          <Switch size="sm" checked={checked} />
        </span>
      ))}
    </div>
  )
}

function SkipDefaults() {
  const rules = [
    { key: 'currency', value: 'CAD', on: true },
    { key: 'customer', value: 'Maya Chen', on: false },
    { key: 'status', value: 'shipped', on: true },
  ]
  return (
    <Shot className="p-3">
      <p className="font-medium">{m.defaults_confirm_title()}</p>
      <ul className="mt-2 border-y py-1 font-mono">
        {rules.map(({ key, value, on }) => (
          <li key={key} className="flex items-center gap-3 py-1.5">
            <Switch
              size="sm"
              checked={on}
              aria-label={m.defaults_enable({ key })}
            />
            <span
              className={cn('w-20 shrink-0', !on && 'text-muted-foreground')}
            >
              {key}
            </span>
            <span className="min-w-0 flex-1 truncate text-muted-foreground">
              {value}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex justify-end gap-2">
        <Button size="sm" variant="outline">
          {m.cancel()}
        </Button>
        <Button size="sm">{m.defaults_confirm()}</Button>
      </div>
    </Shot>
  )
}

/** A new visit to the editor, with orders.xml first and rates.json last used. */
function NewVisit({ resumed }: { resumed?: boolean }) {
  return (
    <>
      <Tabs>
        <Tab name="orders.xml" active={!resumed} />
        <Tab name="rates.json" active={resumed} />
      </Tabs>
      <Code lines={resumed ? PASTED_JSON : ORDER} />
    </>
  )
}

/** The foot of the window, where the sidebar meets the status bar. */
function BottomLine({ aligned = false }: { aligned?: boolean }) {
  return (
    <div className="flex h-24 bg-sidebar text-muted-foreground">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex-1 rounded-br-lg border-r border-b bg-background" />
        <div className="flex h-9 items-center justify-end gap-1 px-2 text-[11px]">
          <IconLock className="size-3" />
          {m.local_only()}
        </div>
      </div>
      <div
        className={cn(
          'flex h-9 items-center gap-2 self-end px-3 [&_svg]:size-4',
          !aligned && 'mb-3',
        )}
      >
        <IconArchive />
        <IconKeyboard />
        <IconSettings />
        <span className="ml-3 font-mono text-[11px]">
          {m.app_version({ version: aligned ? '2.14.1' : '2.14.0' })}
        </span>
      </div>
    </div>
  )
}

/** The top of the window, where the tabs meet the sidebar's search. */
function TopLine({ aligned = false }: { aligned?: boolean }) {
  return (
    <div className="flex h-24 bg-sidebar pt-2 text-muted-foreground">
      <div className="min-w-0 flex-1 rounded-tr-lg border-t border-r bg-background">
        <div className="flex h-10 items-center border-b px-1.5">
          <span className="flex h-7 items-center gap-1.5 rounded-md bg-muted px-2 text-foreground">
            <IconFileCode className="size-3.5" />
            order.xml
          </span>
        </div>
      </div>
      <div className={cn('w-32 px-2', aligned ? 'pt-1' : 'pt-2')}>
        <div className="flex h-8 items-center gap-1.5 rounded-lg border bg-background px-2">
          <IconSearch className="size-3.5 shrink-0" />
          <span className="truncate">{m.explorer_search()}</span>
        </div>
      </div>
    </div>
  )
}

const CODES = ['A-1042', 'A-1043', 'B-2001']
const CODES_IN = CODES.map((code) => `'${code}'`)

/** The command menu's transforms over a list, and the list it becomes. */
function TransformText() {
  const choices = [
    { label: m.transform_lower(), result: CODES.join(' ↵ ').toLowerCase() },
    { label: m.transform_sql_list(), result: CODES_IN.join(', ↵ ') },
    { label: m.transform_sql_in(), result: `IN (${CODES_IN.join(', ')})` },
    { label: m.transform_json_array(), result: JSON.stringify(CODES) },
  ]
  return (
    <Shot>
      <div className="grid grid-cols-2 divide-x border-b">
        <Code lines={CODES} marks={{ 0: 'code', 1: 'code', 2: 'code' }} />
        <Code lines={sql(CODES_IN.join(',\n'), 'roles')} />
      </div>
      <div className="grid p-1">
        <span className="flex items-center justify-between px-2 py-1.5 text-muted-foreground">
          {m.palette_placeholder()}
          <IconSearch className="size-3.5" />
        </span>
        {choices.map(({ label, result }, i) => (
          <span
            key={label}
            className={cn(
              'flex items-center gap-2 rounded-md px-2 py-1.5',
              i === 1 && 'bg-muted',
            )}
          >
            <IconTransform className="size-3.5 shrink-0" />
            <span className="shrink-0">{label}</span>
            <span className="ml-auto min-w-0 truncate pl-4 font-mono text-[11px] text-muted-foreground">
              {result}
            </span>
          </span>
        ))}
      </div>
    </Shot>
  )
}

/** A list as SQL, over the command that wrote it. */
function SqlCondition({ lines, hint }: { lines: Array<string>; hint: string }) {
  return (
    <div className="flex h-full flex-col justify-between">
      <Code lines={sql(lines.join('\n'), 'roles')} />
      <div className="border-t p-1">
        <span className="flex items-center gap-2 rounded-md bg-muted px-2 py-1.5">
          <IconTransform className="size-3.5 shrink-0" />
          <span className="shrink-0">{m.transform_sql_in()}</span>
          <span className="ml-auto min-w-0 truncate pl-2 font-mono text-[10px] text-muted-foreground">
            {hint}
          </span>
        </span>
      </div>
    </div>
  )
}

/** A list with repeats, the command that removes them, and what is left. */
function RemoveDuplicates() {
  const [a, b, c] = CODES_IN
  const list = (codes: Array<string>) =>
    sql(`WHERE sku IN (\n\t\t${codes.join(',\n\t\t')}\n\t)`, 'roles')
  return (
    <Shot>
      <div className="grid grid-cols-2 divide-x">
        <Code
          lines={list([a, b, a, c, b])}
          marks={{ 3: 'remove', 5: 'remove' }}
        />
        <Code lines={list(CODES_IN)} />
      </div>
      <div className="border-t p-1">
        <span className="flex items-center gap-2 rounded-md bg-muted px-2 py-1.5">
          <IconTransform className="size-3.5 shrink-0" />
          <span className="shrink-0">{m.transform_duplicates()}</span>
          <span className="ml-auto min-w-0 truncate pl-4 font-mono text-[11px] text-muted-foreground">
            A1, B2, A1 → A1, B2
          </span>
        </span>
      </div>
    </Shot>
  )
}

const ROWS = ['sku,qty,paid', '0042,3,true', '0043,12,']

/** A CSV, the formats it converts to, and the SQL one of them writes. */
function ConvertFile() {
  const formats = [
    { name: 'orders.json', type: m.paste_type_json() },
    { name: 'orders.sql', type: m.paste_type_sql() },
    { name: 'orders.md', type: m.paste_type_md() },
  ]
  return (
    <Shot>
      <div className="grid border-b sm:grid-cols-[2fr_3fr] sm:divide-x">
        <div className="min-w-0 max-sm:border-b">
          <PillTabs>
            <PillTab name="orders.csv" active />
          </PillTabs>
          <Code lines={ROWS} format={(line) => line} />
        </div>
        <div className="min-w-0">
          <PillTabs>
            <PillTab name="orders.sql" active />
          </PillTabs>
          <Code
            lines={sql(
              `INSERT INTO orders (sku, qty, paid) VALUES\n('0042', 3, TRUE),\n('0043', 12, NULL);`,
              'roles',
            )}
          />
        </div>
      </div>
      <div className="grid p-1">
        {formats.map(({ name, type }, i) => (
          <span
            key={name}
            className={cn(
              'flex items-center gap-2 rounded-md px-2 py-1.5',
              i === 1 && 'bg-muted',
            )}
          >
            <IconFileExport className="size-3.5 shrink-0" />
            <span className="shrink-0">{m.convert_to({ type })}</span>
            <span className="ml-auto min-w-0 truncate pl-4 font-mono text-[11px] text-muted-foreground">
              {name}
            </span>
          </span>
        ))}
      </div>
    </Shot>
  )
}

/**
 * 2.20.0: tabs sit flat on the bar, the side panel loses its title bar, and
 * each file gets a toolbar: its type, whether it's valid, Code, Split or Tree,
 * and its main actions.
 */
function FileToolbar() {
  const lines = [ORDER[0], ORDER[2], '  <total>128.00</total>', ORDER[4]]
  const tree: Array<[number, string, string?]> = [
    [0, 'order', 'id=4821'],
    [1, 'status', 'shipped'],
    [1, 'total', '128.00'],
  ]
  const rows = (
    <div className="py-1.5 font-mono text-[11px] leading-5">
      {tree.map(([depth, name, value]) => (
        <div
          key={name}
          style={{ paddingLeft: `${0.75 + depth * 0.75}rem` }}
          className="flex gap-2 whitespace-nowrap"
        >
          <span className="text-syntax-tag">{name}</span>
          {value && <span className="text-foreground/80">{value}</span>}
        </div>
      ))}
    </div>
  )
  const icon = '[&_svg]:size-3.5 [&_svg]:shrink-0'
  const before = (
    <div className="flex h-60 flex-col">
      <div className="flex h-8 shrink-0 items-end bg-muted/60 px-1.5 pt-1 shadow-[inset_0_-1px_var(--border)]">
        <span className="flex h-full items-center gap-1.5 rounded-t-lg border border-b-0 bg-background px-2 text-[11px] font-medium">
          <IconFileCode className="size-3.5 text-(--hl-amber)" />
          order.xml
          <IconChevronDown className="size-3 text-muted-foreground" />
        </span>
      </div>
      <Code lines={lines} />
      <div className="flex-1 border-t">
        <div
          className={cn(
            'flex h-7 items-center gap-2 border-b bg-muted/40 px-3 text-[10px] text-muted-foreground uppercase',
            icon,
          )}
        >
          <span className="flex-1 truncate">{m.panel_structure()}</span>
          <IconLayoutSidebarRight />
          <IconX />
        </div>
        {rows}
      </div>
    </div>
  )
  const view = (Icon: typeof IconCode, on?: boolean) => (
    <span
      className={cn(
        'grid h-5 w-6 place-items-center rounded-sm',
        on ? 'bg-background shadow-xs' : 'text-muted-foreground',
      )}
    >
      <Icon />
    </span>
  )
  const after = (
    <div className="flex h-60 flex-col">
      <div className="flex h-8 shrink-0 items-stretch bg-chrome text-[11px] shadow-[inset_0_-1px_var(--border)]">
        <span className="flex items-center gap-1.5 border-r bg-background px-2.5 font-medium shadow-[inset_0_2px_0_var(--brand)]">
          <IconFileCode className="size-3.5 text-(--hl-amber)" />
          order.xml
          <IconX className="size-3 text-muted-foreground" />
        </span>
        <span className="flex items-center gap-1.5 px-2.5 text-muted-foreground">
          <IconFileCode className="size-3.5" />
          notes.md
        </span>
      </div>
      <div
        className={cn(
          'flex h-9 shrink-0 items-center gap-1.5 border-b px-2 text-[11px]',
          icon,
        )}
      >
        <span className="flex items-center gap-1.5 font-medium">
          <span className="size-1.5 rounded-full bg-(--hl-amber)" />
          {m.paste_type_xml()}
        </span>
        <IconCircleCheck className="text-success" />
        <span className="ml-1 flex items-center rounded-md bg-muted p-0.5">
          {view(IconCode)}
          {view(IconLayoutRows, true)}
          {view(IconBinaryTree2)}
        </span>
        <span className="ml-auto flex items-center gap-2.5 text-muted-foreground">
          <IconWand />
          <IconCopy />
          <IconDots />
        </span>
      </div>
      <Code lines={lines} />
      <div className="flex-1 border-t">{rows}</div>
    </div>
  )
  return <BeforeAfter before={before} after={after} />
}

/** The General settings, before and after every control moved to the right. */
function SettingsRows({ aligned }: { aligned?: boolean }) {
  const select = (value: string) => (
    <span className="flex h-7 w-28 items-center justify-between rounded-md border border-input pr-2 pl-2.5">
      <span className="truncate">{value}</span>
      <IconSelector className="size-4 shrink-0 text-muted-foreground" />
    </span>
  )
  const row = 'flex min-h-9 items-center justify-between gap-3 px-3'
  return (
    <div className="flex flex-col py-1">
      <div className={row}>
        <span className="truncate">{m.panel_position()}</span>
        {select(m.panel_position_auto())}
      </div>
      <div className={row}>
        {m.code_font()}
        {select('Geist Mono')}
      </div>
      {aligned ? (
        <div className={row}>
          {m.code_size()}
          <span className="flex h-7 gap-0.5 rounded-md bg-foreground/5 p-0.5 font-medium dark:bg-foreground/7">
            {codeSizes.map((size) => (
              <span
                key={size}
                className={cn(
                  'grid place-items-center rounded-sm px-1.5 text-muted-foreground tabular-nums',
                  size === 14 &&
                    'bg-background text-foreground raised dark:bg-foreground/14',
                )}
              >
                {size}
              </span>
            ))}
          </span>
        </div>
      ) : (
        <div className="flex flex-col gap-2 px-3 pt-0.5 pb-2.5">
          {m.code_size()}
          <span className="flex h-7 divide-x divide-input rounded-md border border-input font-medium">
            {codeSizes.map((size) => (
              <span
                key={size}
                className={cn(
                  'grid flex-1 place-items-center tabular-nums',
                  size === 14 && 'bg-muted',
                )}
              >
                {size}
              </span>
            ))}
          </span>
        </div>
      )}
    </div>
  )
}

/** The file bar over the command menu, with an icon of its own in each or shared. */
function ActionIcons({ shared }: { shared?: boolean }) {
  const actions = [
    { label: m.card_copy(), bar: IconCopy, menu: IconClipboard },
    { label: m.bar_convert(), bar: IconTransform, menu: IconFileExport },
    { label: m.card_share(), bar: IconShare2, menu: IconLink },
  ]
  if (shared) {
    actions[0].menu = IconCopy
    actions[1].bar = IconFileExport
    actions[2].menu = IconShare2
  }
  return (
    <>
      <div className="flex h-10 items-center justify-between gap-1 border-b px-3">
        {actions.map(({ label, bar: Icon }) => (
          <span key={label} className="flex items-center gap-1.5">
            <Icon className="size-4 text-muted-foreground" />
            {label}
          </span>
        ))}
      </div>
      <div className="p-1.5 text-[13px]">
        <div
          className={cn(
            'px-2 pt-1 pb-1.5 font-medium text-muted-foreground',
            shared ? 'text-xs' : 'text-[11px] tracking-wide uppercase',
          )}
        >
          {m.palette_current()}
        </div>
        {actions.map(({ label, menu: Icon }) => (
          <div key={label} className="flex h-8 items-center gap-2.5 px-2.5">
            <Icon className="size-4 text-muted-foreground" />
            {label}
          </div>
        ))}
      </div>
    </>
  )
}

/** A right-clicked tab, with its menu at the far right or at the pointer. */
function TabRightClick({ atPointer }: { atPointer?: boolean }) {
  return (
    <div className="h-48">
      <div className="flex h-9 items-stretch border-b bg-chrome">
        <span className="flex items-center gap-2 border-r bg-background px-3 shadow-[inset_0_2px_0_var(--brand)]">
          <IconFileCode className="size-3.5 text-(--hl-amber)" />
          order.xml
        </span>
        <span className="flex items-center gap-2 px-3 text-muted-foreground">
          <IconFileCode className="size-3.5" />
          notes.md
        </span>
      </div>
      <div className="flex h-10 items-center justify-end border-b px-3">
        <IconDots className="size-4 text-muted-foreground" />
      </div>
      <IconPointer className="absolute top-5 left-10 z-20 size-4 fill-background" />
      <div
        className={cn(
          'absolute w-36 rounded-lg bg-popover p-1 text-[13px] elevated',
          atPointer ? 'top-6 left-11' : 'top-18 right-2',
        )}
      >
        {[
          { label: m.card_copy(), Icon: IconCopy },
          { label: m.bar_convert(), Icon: IconFileExport },
          { label: m.card_share(), Icon: IconShare2 },
        ].map(({ label, Icon }) => (
          <div key={label} className="flex h-8 items-center gap-2 px-2">
            <Icon className="size-4 text-muted-foreground" />
            {label}
          </div>
        ))}
      </div>
    </div>
  )
}

/** The file bar with its Actions button, and the list it opens. */
function ActionsMenu() {
  return (
    <>
      <div className="flex h-10 items-center justify-end gap-4 border-b px-3">
        <span className="flex items-center gap-1.5 text-muted-foreground max-sm:hidden">
          <IconShare2 className="size-4" />
          {m.card_share()}
        </span>
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <IconDownload className="size-4" />
          {m.file_download()}
        </span>
        <span className="-mx-2 flex h-7 items-center gap-1.5 rounded-md bg-muted px-2">
          <IconBolt className="size-4" />
          {m.bar_actions()}
        </span>
        <IconDots className="size-4 text-muted-foreground" />
      </div>
      <div className="bg-muted/50 p-4">
        <div className="mx-auto max-w-md rounded-xl bg-popover text-[13px] elevated">
          <div className="flex h-11 items-center gap-2.5 border-b px-4 text-muted-foreground">
            <IconSearch className="size-4" />
            {m.palette_actions_placeholder()}
          </div>
          <div className="p-1.5">
            <div className="px-2 pt-1 pb-1.5 text-xs font-medium text-muted-foreground">
              {m.palette_current()}
            </div>
            {[
              { label: m.edit_find(), Icon: IconSearch },
              { label: m.edit_replace(), Icon: IconReplace },
              { label: m.action_format(), Icon: IconWand },
              { label: m.file_copy(), Icon: IconCopy },
            ].map(({ label, Icon }, index) => (
              <div
                key={label}
                className={cn(
                  'flex h-8 items-center gap-2.5 rounded-lg px-2.5',
                  index === 0 && 'bg-brand/10 dark:bg-brand/18',
                )}
              >
                <Icon className="size-4 text-muted-foreground" />
                {label}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}

export const previews: Record<string, ComponentType> = {
  '2.33.0': figure(RemoveDuplicates),
  '2.32.0': () => (
    <Figure>
      <BeforeAfter
        before={
          <Code lines={sql(deleteOrders(ORDER_IDS.join(', ')), 'roles')} />
        }
        after={
          <Code
            lines={sql(
              deleteOrders(`\n\t\t${ORDER_IDS.join(',\n\t\t')}\n\t`),
              'roles',
            )}
          />
        }
      />
    </Figure>
  ),
  '2.31.0': () => (
    <Figure>
      <Shot>
        <ActionsMenu />
      </Shot>
    </Figure>
  ),
  '2.30.1': () => (
    <Figure>
      <BeforeAfter
        before={<TabRightClick />}
        after={<TabRightClick atPointer />}
      />
    </Figure>
  ),
  '2.30.0': () => (
    <Figure>
      <BeforeAfter before={<ActionIcons />} after={<ActionIcons shared />} />
    </Figure>
  ),
  '2.29.0': () => (
    <Figure>
      <BeforeAfter before={<SettingsRows />} after={<SettingsRows aligned />} />
    </Figure>
  ),
  '2.28.0': () => (
    <Figure>
      <Shot>
        <div className="flex items-center gap-2 border-b bg-muted/50 px-4 py-2.5 text-sm font-medium">
          <IconKeyboard className="size-4 text-muted-foreground" />
          {m.shortcuts_title()}
        </div>
        <div className="divide-y px-4">
          {[
            { label: m.file_new(), shortcut: desktopShortcuts.newFile },
            { label: m.shortcuts_rename(), shortcut: shortcuts.rename },
            {
              label: m.shortcuts_tab_close(),
              shortcut: desktopShortcuts.closeTab,
            },
            { label: m.palette_title(), shortcut: desktopShortcuts.palette },
          ].map(({ label, shortcut }) => (
            <div key={label} className="flex items-center gap-3 py-2">
              {label}
              <Keys shortcut={shortcut} />
            </div>
          ))}
        </div>
      </Shot>
    </Figure>
  ),
  '2.27.0': () => (
    <Figure>
      <Shot>
        <PrivacyPage />
      </Shot>
    </Figure>
  ),
  '2.25.0': () => (
    <Figure>
      <Shot>
        <HistoryList />
      </Shot>
    </Figure>
  ),
  '2.24.0': () => (
    <Figure>
      <Shot>
        <div className="flex items-center gap-2 border-b px-3 py-2 text-muted-foreground">
          <IconCode className="size-4" />
          <span className="font-medium text-foreground">order.xml</span>
          <span className="ml-auto flex items-center gap-1.5 rounded-md bg-muted px-2 py-1">
            <IconFold className="size-4" />
            {m.find_fold_all()}
          </span>
          <IconWand className="size-4" />
        </div>
        <Code
          lines={[
            '<order>',
            '  <item id="42"/>',
            '  <item id="73"/>',
            '</order>',
          ]}
          marks={{ 1: 'active', 2: 'active' }}
        />
        <div className="grid gap-1 border-t p-2">
          {[
            m.xml_cmd_wrap(),
            m.xml_cmd_duplicate(),
            m.xml_cmd_toChildren(),
          ].map((label, i) => (
            <div
              key={label}
              className={cn(
                'flex items-center gap-2 rounded-md px-2 py-1.5',
                i === 0 && 'bg-muted',
              )}
            >
              <IconCode className="size-4 shrink-0 text-muted-foreground" />
              {label}
              {i === 0 && <Kbd className="ml-auto">↵</Kbd>}
            </div>
          ))}
        </div>
      </Shot>
    </Figure>
  ),
  '2.23.0': () => (
    <Figure>
      <BeforeAfter
        before={
          <Code
            lines={[
              '<order xmlns:s="urn:shop">',
              '  <item>',
              '    <id>42</id>',
              '  </item>',
              '</order>',
            ]}
            marks={{ 1: 'code', 2: 'code', 3: 'code' }}
          />
        }
        after={
          <Code
            lines={[
              '<order xmlns:s="urn:shop">',
              '  <s:product>',
              '    <s:id>42</s:id>',
              '  </s:product>',
              '</order>',
            ]}
            marks={{ 1: 'add', 2: 'add', 3: 'add' }}
          />
        }
      />
    </Figure>
  ),
  '2.22.0': () => (
    <Figure>
      <BeforeAfter before={<FindWithList />} after={<FindWithList list />} />
    </Figure>
  ),
  '2.21.0': () => (
    <Figure>
      <BeforeAfter before={<SearchExample all />} after={<EveryMatch />} />
    </Figure>
  ),
  '2.20.0': figure(FileToolbar),
  '2.19.0': figure(ConvertFile),
  '2.18.0': () => (
    <Figure>
      <BeforeAfter
        before={
          <SqlCondition
            lines={[
              `IN (${CODES_IN[0]},`,
              `${CODES_IN[1]},`,
              `${CODES_IN[2]})`,
            ]}
            hint={`IN (${CODES_IN.join(', ↵ ')})`}
          />
        }
        after={
          <SqlCondition
            lines={[
              'IN (',
              `\t${CODES_IN[0]},`,
              `\t${CODES_IN[1]},`,
              `\t${CODES_IN[2]}`,
              ')',
            ]}
            hint="A1, B2 → IN ('A1', 'B2')"
          />
        }
      />
    </Figure>
  ),
  '2.17.0': () => (
    <Figure>
      <BeforeAfter
        before={<Code lines={sql(`IN (${CODES_IN.join(', ')})`, 'roles')} />}
        after={<Code lines={sql(`IN (${CODES_IN.join(',\n')})`, 'roles')} />}
      />
    </Figure>
  ),
  '2.16.0': figure(TransformText),
  '2.15.0': figure(CsvFiles),
  '2.14.2': () => (
    <Figure>
      <BeforeAfter before={<TopLine />} after={<TopLine aligned />} />
    </Figure>
  ),
  '2.14.1': () => (
    <Figure>
      <BeforeAfter before={<BottomLine />} after={<BottomLine aligned />} />
    </Figure>
  ),
  '2.14.0': () => (
    <Figure>
      <Shot className="mx-auto w-full max-w-xs">
        <div className="grid gap-0.5 p-2 [&_svg]:size-3.5">
          <div className="flex items-center gap-1.5 px-1.5 py-1 font-medium">
            <IconBrowser />
            {m.explorer_browser()}
          </div>
          <div className="ml-3 flex items-center gap-1.5 border-l px-2 py-1 text-muted-foreground">
            <IconFileCode />
            order.xml
          </div>
          <div className="ml-3 flex items-center gap-1.5 border-l px-2 py-1 text-muted-foreground">
            <IconJson />
            rates.json
          </div>
        </div>
        <div className="flex items-center gap-0.5 border-t p-2 text-muted-foreground [&_svg]:size-4">
          <span className="p-1">
            <IconArchive />
          </span>
          <span className="p-1">
            <IconKeyboard />
          </span>
          <span className="p-1">
            <IconSettings />
          </span>
          <span className="flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-foreground">
            <IconDeviceDesktopDown />
            {m.app_install()}
          </span>
          <span className="ml-auto font-mono text-[11px]">
            {m.app_version({ version: '2.14.0' })}
          </span>
        </div>
      </Shot>
    </Figure>
  ),
  '2.13.0': () => (
    <Figure>
      <Shot>
        <div className="flex items-center gap-2 border-b px-3 py-2">
          <span className="flex gap-1.5">
            {['close', 'minimize', 'zoom'].map((control) => (
              <span key={control} className="size-2.5 rounded-full bg-muted" />
            ))}
          </span>
          <Logo className="ml-2 size-4" />
          <span className="truncate">order.xml | {site.name}</span>
        </div>
        <Tabs>
          <Tab name="order.xml" active />
          <Tab name="rates.json" />
        </Tabs>
        <Code lines={ORDER} />
      </Shot>
    </Figure>
  ),
  '2.12.0': () => <FileSheets />,
  '2.11.0': () => (
    <BeforeAfter
      before={<Code lines={sql(TABLE_BEFORE, 'roles')} wrap />}
      after={<Code lines={sql(TABLE, 'roles')} />}
    />
  ),
  '2.10.0': () => (
    <Figure>
      <Shot>
        <div className="flex flex-col gap-3 p-4 text-xs">
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium">{m.workspace_title()}</span>
            <span className="text-muted-foreground">
              {m.workspace_description()}
            </span>
          </div>
          <span className="flex items-center gap-2 rounded-md border px-3 py-2 font-mono">
            <IconFolderRoot className="size-4 text-muted-foreground" />
            ~/Editor
          </span>
          <span className="flex flex-wrap justify-end gap-2">
            <span className="rounded-md border px-2.5 py-1.5">
              {m.workspace_choose()}
            </span>
            <span className="rounded-md bg-primary px-2.5 py-1.5 text-primary-foreground">
              {m.workspace_use()}
            </span>
          </span>
        </div>
      </Shot>
    </Figure>
  ),
  '2.9.1': () => (
    <BeforeAfter
      className="p-3"
      before={<span>{m.saved_to_disk({ name: 'notes.txt' })}</span>}
      after={
        <div className="grid gap-2">
          <span>{m.disk_changed({ name: 'notes.txt' })}</span>
          <span className="w-fit rounded border px-2 py-1">
            {m.disk_overwrite()}
          </span>
        </div>
      }
    />
  ),
  '2.9.0': () => (
    <Figure>
      <Shot>
        <div className="flex items-center gap-2 border-b p-2 text-xs [&_svg]:size-4">
          <IconLayoutColumns />
          {m.pane_side_by_side()}
          <span className="ml-auto flex items-center gap-1">
            <IconCheck />
            {m.pane_sync_scroll()}
          </span>
        </div>
        <div className="grid grid-cols-2 divide-x">
          <Code lines={ORDER} />
          <Code lines={ORDER} />
        </div>
      </Shot>
    </Figure>
  ),
  '2.8.0': () => (
    <Figure>
      <BeforeAfter before={<NewVisit />} after={<NewVisit resumed />} />
    </Figure>
  ),
  '2.7.1': () => (
    <Figure>
      <BeforeAfter
        before={
          <Code
            lines={['<order>', '  <id>482</id>', '</order>']}
            marks={{ 1: 'remove' }}
          />
        }
        after={
          <Code
            lines={['<order>', '  <id>4821</id>', '</order>']}
            marks={{ 1: 'add' }}
          />
        }
      />
    </Figure>
  ),
  '2.7.0': () => (
    <Figure>
      <Shot className="mx-auto w-full max-w-lg">
        <SearchExample filtered />
      </Shot>
    </Figure>
  ),
  '2.6.0': figure(SkipDefaults),
  '2.5.0': () => (
    <Figure>
      <BeforeAfter
        before={<LabelRenderer labelary={false} />}
        after={<LabelRenderer labelary />}
      />
    </Figure>
  ),
  '2.4.0': () => (
    <Figure>
      <BeforeAfter
        before={<CleanupSwitches on={false} />}
        after={<CleanupSwitches on />}
      />
    </Figure>
  ),
  '2.3.0': () => (
    <Figure>
      <Shot>
        <PillTabs>
          <PillTab name="label.zpl" active />
        </PillTabs>
        <Code lines={['^XA', '^FO50,50^FDOrder 4821^FS', '^XZ']} />
        <StatusBar className="justify-end">
          <IconLock className="size-3" />
          {m.local_only()}
          <span className="mx-1 h-3 w-px bg-border" />
          <IconAdjustmentsHorizontal className="size-3" />4 × 6 in · 203 dpi
        </StatusBar>
      </Shot>
    </Figure>
  ),
  '2.2.0': figure(SameControlsEverywhere),
  '2.1.0': figure(RestoreAfterErase),
  '1.74.0': figure(RecoveryScreen),
  '1.73.0': figure(RemovePrefix),
  '1.72.0': figure(KeyCaps, ShortcutList),
  '1.71.0': figure(PlainTextNote),
  '1.70.0': figure(GitDiff),
  '1.69.0': figure(VarsOff),
  '1.68.1': figure(SearchTypingPause),
  '1.68.0': figure(FindInAllFiles),
  '1.67.0': figure(FindInOpenFiles),
  '1.66.0': figure(SettingsPageLook),
  '1.65.0': figure(MovablePanes),
  '1.63.3': figure(KeptEscapedQuotes),
  '1.63.2': figure(SafeDiskRefresh),
  '1.63.0': figure(UnwrappedXml),
  '1.62.0': figure(SoapNamespaces),
  '1.61.0': figure(JoinedValues),
  '1.60.0': figure(SettingsAsTab),
  '1.59.0': figure(SettingsInOnePlace),
  '1.58.0': figure(BiggerEditorText),
  '1.57.0': figure(ReadableMarkdown),
  '1.56.0': figure(ToggleAtEdge),
  '1.55.0': figure(NoSidebarLogo),
  '1.54.0': figure(ResizableSidebar),
  '1.53.0': figure(HideFileType),
  '1.52.0': figure(ColoredFileIcons),
  '1.51.0': figure(SidebarRight),
  '1.50.4': figure(CompareWrap),
  '1.50.0': figure(AboutHero),
  '1.49.0': figure(ShellRedesign),
  '1.48.0': figure(InlineHeadingLevels),
  '1.47.0': figure(HeadingLevels),
  '1.46.0': figure(ResizableLiveImages),
  '1.45.0': figure(LiveNoteEmbeds),
  '1.44.0': figure(LiveImages),
  '1.43.0': figure(CenteredBlocks),
  '1.42.0': figure(SerifText),
  '1.41.0': figure(SheetTables),
  '1.40.2': figure(LiveInlineCodePreview),
  '1.40.1': figure(FenceGutterPreview),
  '1.40.0': figure(DragFeedbackPreview),
  '1.39.1': figure(PlainFileGutters),
  '1.39.0': figure(FileMovePreview),
  '1.38.1': figure(LatestSharedLink),
  '1.38.0': figure(ClosedTabsKept),
  '1.37.0': figure(LiveTableCells),
  '1.36.0': figure(LiveCodeAndTables),
  '1.35.0': figure(MarkdownLivePreview),
  '1.34.0': figure(HtmlCodeAsBackticks),
  '1.33.0': figure(HtmlCodeColors),
  '1.32.0': figure(ColoredInlineCode),
  '1.31.0': figure(RevealActiveTab),
  '1.30.0': figure(CodeFonts),
  '1.29.0': figure(SqlColoursEverywhere),
  '1.28.0': figure(RuledTables),
  '1.27.0': figure(TableHelpers),
  '1.26.0': figure(SingleTildeStrike),
  '1.25.0': figure(FormattedProse),
  '1.24.0': figure(SettingsOnPlainFiles),
  '1.23.0': figure(FormattedFences),
  '1.22.1': figure(ColouredFences),
  '1.22.0': figure(ColouredFences),
  '1.21.0': figure(FormattedMarkdown),
  '1.20.0': figure(NoteEmbeds),
  '1.19.1': figure(LightPdf),
  '1.19.0': figure(DraftEditor),
  '1.18.1': figure(FileTitleAndLogo),
  '1.18.0': figure(PasteBar),
  '1.17.0': figure(FileTitleAndLogo),
  '1.16.0': figure(MarkdownPdf),
  '1.15.0': figure(ImageFiles),
  '1.14.0': figure(UnsupportedFiles),
  '1.13.1': figure(SquareCode),
  '1.13.0': figure(PastedImage),
  '1.12.1': figure(PaddedCode),
  '1.12.0': figure(BlueCode),
  '1.11.1': figure(QuietCode),
  '1.11.0': figure(CodeBlockFrame),
  '1.10.0': figure(ObsidianVault),
  '1.9.0': figure(ExplorerNewMenu),
  '1.8.1': figure(ExplorerHints),
  '1.8.0': figure(FolderWorkspaces),
  '1.7.2': figure(ExplorerHover),
  '1.6.2': figure(HeaderWithoutRepeat),
  '1.6.0': figure(RenamedSite),
  '1.7.0': figure(ExplorerPreview),
  '1.5.0': figure(PlainTextFile),
  '1.4.0': figure(MarkdownPreview),
  '1.3.0': figure(DollarWrappedVars),
  '1.2.0': figure(PinTagGoTo),
  '1.1.0': figure(ProblemLanguage),
  '0.190.0': figure(PinOccurrenceRepeated),
  '0.189.0': figure(PinOccurrenceDiff),
  '0.188.0': figure(PinOccurrenceRail),
  '0.187.0': figure(FlatRecordsRuled),
  '0.186.0': figure(FlatRecordsBelow),
  '0.185.0': figure(PinOccurrenceRevert),
  '0.184.0': figure(PinOccurrenceList),
  '0.183.0': figure(PinOccurrences),
  '0.182.0': figure(NoticeSlot),
  '0.181.0': figure(BottomBarMenus),
  '0.180.0': figure(BottomBarOverflow),
  '0.179.0': figure(PinTagChipClick),
  '0.178.0': figure(PinTagChipStart),
  '0.177.0': figure(PinTagChips),
  '0.176.0': figure(PinCopyNames),
  '0.175.0': figure(ZplCentered),
  '0.174.0': figure(ZplQuietStatus),
  '0.173.0': figure(PaneButtonPlaces),
  '0.172.0': figure(ClosePane),
  '0.171.1': figure(ZplTabSheet),
  '0.171.0': figure(WordWrap),
  '0.170.2': figure(TabClickOutline),
  '0.170.1': figure(TabFocusRing),
  '0.170.0': figure(CardTabs),
  '0.169.0': figure(ZplOneBar),
  '0.168.0': figure(ZplPreviewOnTop),
  '0.167.2': figure(ZplLoneToolbar),
  '0.167.1': figure(ZplSideBySide),
  '0.167.0': figure(PaneTabs),
  '0.166.0': figure(ZplWorkspace),
  '0.165.1': figure(ChangeTypeEmpty),
  '0.164.1': figure(PrefixedPins),
  '0.164.0': figure(FoldedNotes),
  '0.163.0': figure(ReleasePictures),
  '0.162.0': figure(SqlColours),
  '0.161.0': figure(SqlFormat),
  '0.160.0': figure(AboutGrid),
  '0.159.2': figure(Showcase),
  '0.159.0': figure(ChangeType),
  '0.158.1': figure(PasteTemplate),
  '0.158.0': figure(PasteDialog, EmptyFile),
  '0.157.0': figure(FlatFiles),
  '0.156.1': figure(TabCompletion),
  '0.156.0': figure(AbsentHighlights),
  '0.155.0': figure(Tooltips),
  '0.154.1': figure(Alignment),
  '0.154.0': figure(WelcomeSnippet),
  '0.153.0': figure(WelcomeRestored),
  '0.152.0': figure(WelcomeSimple),
  '0.151.0': figure(EarlierReleases),
  '0.150.0': figure(ChangelogRows),
  '0.149.0': figure(AutoProfile),
  '0.148.0': figure(ChangelogLink),
  '0.147.0': figure(VersionInBar),
  '0.146.0': figure(LabelledSwitches),
  '0.127.0': figure(BrowserTabs, GreyscaleSyntax),
  '0.98.0': figure(SortOrder),
  '0.84.0': figure(CompareTabs),
  '0.31.0': figure(FirstEditor),
}
