import { useSelector } from '@tanstack/react-store'
import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useEffect, useMemo, useRef } from 'react'

import { editorStore, revealRange } from '#/components/editor/editor-store'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#/components/ui/table'
import { csvFields } from '#/lib/csv/parse'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { CsvField, CsvFile, CsvRow } from '#/lib/csv/parse'

interface Row {
  line: number
  to: number
  fields: Array<CsvField>
}

const features = tableFeatures({})
const helper = createColumnHelper<typeof features, Row>()

/** A row and the rule under it, in pixels. The header is as tall. */
const ROW_HEIGHT = 29
/**
 * About how many rows, spread over the file, are read to size the columns,
 * which then stay put while scrolling.
 */
const SIZED_ROWS = 200
const MIN_CHARS = 4
const MAX_CHARS = 40

/** The line column's width in characters. */
const LINE_CHARS = 7

/** The width of `count` columns holding `chars` characters, padding included. */
const columnWidth = (chars: number, count = 1) =>
  `calc(${chars}ch + ${count * 1.25}rem)`

const DELIMITER_NAMES: Partial<Record<string, () => string>> = {
  ',': m.csv_comma,
  ';': m.csv_semicolon,
  '\t': m.csv_tab,
  '|': m.csv_pipe,
}

/** The columns, by the name in the header row or else their number, with a width in characters. */
function readColumns(csv: CsvFile) {
  const fields = (row: CsvRow) => csvFields(csv.text, row, csv.delimiter)
  const header = csv.header ? fields(csv.header) : []
  const sizes = Array.from({ length: csv.width }, () => MIN_CHARS)
  // The last row too: numbers that count up are longest there.
  const step = Math.ceil(csv.rows.length / SIZED_ROWS)
  const last = csv.rows.length - 1
  const sized = csv.rows.filter((_, i) => i % step === 0 || i === last)
  for (const row of [header, ...sized.map(fields)])
    for (const [i, { value }] of row.entries())
      sizes[i] = Math.min(MAX_CHARS, Math.max(sizes[i], value.length))
  return sizes.map((size, i) => ({
    name: header.at(i)?.value.trim() || `#${i + 1}`,
    field: header.at(i),
    size,
  }))
}

/** The last row starting at or before `pos`, unless `pos` is past its end. */
function rowIndexAt(rows: ReadonlyArray<CsvRow>, pos: number) {
  let low = 0
  let high = rows.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (rows[middle].from <= pos) low = middle + 1
    else high = middle
  }
  return low > 0 && pos <= rows[low - 1].to ? low - 1 : -1
}

/** Rows of the delimited file in the editor, under their column names. */
export function CsvTable() {
  const csv = useSelector(editorStore, (s) => s.doc.csv)
  if (!csv?.width)
    return <p className="p-4 text-sm text-muted-foreground">{m.csv_empty()}</p>
  return <Rows csv={csv} />
}

function Rows({ csv }: { csv: CsvFile }) {
  const pos = useSelector(editorStore, (s) => s.pos)
  const wrapRef = useRef<HTMLDivElement>(null)
  const activeRef = useRef<HTMLTableCellElement>(null)
  const columns = useMemo(() => readColumns(csv), [csv])
  const chars = columns.reduce((sum, { size }) => sum + size, 0)
  const tableColumns = useMemo(
    () =>
      helper.columns([
        helper.accessor('line', { header: () => m.flat_line() }),
        ...columns.map(({ name }, i) =>
          helper.accessor((row) => row.fields.at(i)?.value ?? '', {
            id: `column-${i}`,
            header: name,
          }),
        ),
      ]),
    [columns],
  )

  // TanStack Virtual is a known React Compiler opt-out; nothing it returns is
  // passed to a memoized child, so skipping compilation here is harmless.
  // react-doctor-disable-next-line react-hooks-js/incompatible-library
  const virtualizer = useVirtualizer({
    count: csv.rows.length,
    // The table's own container scrolls both ways, so the header and line
    // column can stick.
    getScrollElement: () =>
      wrapRef.current?.querySelector<HTMLElement>(
        '[data-slot=table-container]',
      ) ?? null,
    estimateSize: () => ROW_HEIGHT,
    overscan: 12,
    // The header, which rows start under and stay clear of.
    scrollMargin: ROW_HEIGHT,
    scrollPaddingStart: ROW_HEIGHT,
  })
  const items = virtualizer.getVirtualItems()
  const above = items.length ? items[0].start - ROW_HEIGHT : 0
  const below = items.length
    ? virtualizer.getTotalSize() - (items[items.length - 1].end - ROW_HEIGHT)
    : 0

  // Only the rows on screen are split into fields.
  const data = useMemo(
    () =>
      items.flatMap(({ index }): Array<Row> => {
        const row = csv.rows.at(index)
        if (!row) return []
        const { line, to } = row
        return [{ line, to, fields: csvFields(csv.text, row, csv.delimiter) }]
      }),
    [csv, items],
  )
  const table = useTable({ features, columns: tableColumns, data })

  // The cell the cursor is in: the last one that starts before it.
  const inHeader =
    !!csv.header && pos >= csv.header.from && pos <= csv.header.to
  const current = inHeader ? -1 : rowIndexAt(csv.rows, pos)
  const currentRow = inHeader ? csv.header : csv.rows.at(current)
  const currentColumn =
    currentRow && (inHeader || current >= 0)
      ? csvFields(csv.text, currentRow, csv.delimiter).filter(
          (field) => field.start <= pos,
        ).length - 1
      : -1

  useEffect(() => {
    if (current >= 0) virtualizer.scrollToIndex(current, { align: 'auto' })
    // Once the row is there, if it was scrolled out of view.
    const frame = requestAnimationFrame(() =>
      activeRef.current?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
      }),
    )
    return () => cancelAnimationFrame(frame)
  }, [virtualizer, current, currentColumn])

  const cellClass = (active: boolean) =>
    cn(
      'scroll-mt-8 scroll-ml-18 border-r border-b p-0',
      active && 'outline outline-foreground -outline-offset-1',
    )

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        ref={wrapRef}
        className="min-h-0 flex-1 [&>[data-slot=table-container]]:h-full"
      >
        <Table
          className="table-fixed border-separate border-spacing-0 font-mono"
          style={{ width: columnWidth(LINE_CHARS + chars, columns.length + 1) }}
          aria-rowcount={csv.rows.length + 1}
        >
          <colgroup>
            <col style={{ width: columnWidth(LINE_CHARS) }} />
            {columns.map(({ size }, i) => (
              <col key={i} style={{ width: columnWidth(size) }} />
            ))}
          </colgroup>
          <TableHeader className="sticky top-0 z-20 bg-background">
            {table.getHeaderGroups().map((group) => (
              <TableRow
                key={group.id}
                aria-rowindex={1}
                className="hover:bg-transparent"
              >
                {group.headers.map((header, i) => {
                  if (i === 0)
                    return (
                      <TableHead
                        key={header.id}
                        className="sticky left-0 z-10 h-[29px] border-r border-b bg-background font-sans text-muted-foreground"
                      >
                        <table.FlexRender header={header} />
                      </TableHead>
                    )
                  const { field, name } = columns[i - 1]
                  const active = inHeader && currentColumn === i - 1
                  return (
                    <TableHead
                      key={header.id}
                      ref={active ? activeRef : undefined}
                      className={cn(cellClass(active), 'h-[29px]')}
                    >
                      {field ? (
                        <CellButton
                          column={name}
                          value=""
                          onClick={() =>
                            revealRange(field.from, field.to, false)
                          }
                        >
                          <table.FlexRender header={header} />
                        </CellButton>
                      ) : (
                        <span className="px-2 font-sans text-muted-foreground">
                          <table.FlexRender header={header} />
                        </span>
                      )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {above > 0 && <Spacer height={above} />}
            {table.getRowModel().rows.map((row, r) => {
              const { index } = items[r]
              const selected = index === current
              return (
                <TableRow
                  key={index}
                  aria-rowindex={index + 2}
                  data-state={selected ? 'selected' : undefined}
                  className="group/row"
                >
                  {row.getAllCells().map((cell, i) => {
                    const { fields, line, to } = row.original
                    // The line column reveals the whole row.
                    const field = i === 0 ? null : fields.at(i - 1)
                    const active = selected && currentColumn === i - 1
                    const value = String(cell.getValue())
                    return (
                      <TableCell
                        key={cell.id}
                        ref={active ? activeRef : undefined}
                        className={
                          i === 0
                            ? 'sticky left-0 z-10 border-r border-b bg-background p-0 text-muted-foreground group-hover/row:bg-muted group-data-[state=selected]/row:bg-muted'
                            : cellClass(active)
                        }
                      >
                        <CellButton
                          column={i === 0 ? m.flat_line() : columns[i - 1].name}
                          value={i === 0 ? String(line) : value}
                          onClick={() =>
                            i === 0
                              ? revealRange(to, fields[0].start, false)
                              : revealRange(
                                  field?.from ?? to,
                                  field?.to ?? to,
                                  false,
                                )
                          }
                        >
                          <table.FlexRender cell={cell} />
                        </CellButton>
                      </TableCell>
                    )
                  })}
                </TableRow>
              )
            })}
            {below > 0 && <Spacer height={below} />}
          </TableBody>
        </Table>
      </div>
      <p className="flex h-6 shrink-0 items-center border-t px-3 font-mono text-[11px] text-muted-foreground">
        {m.csv_summary({
          rows: csv.rows.length,
          columns: csv.width,
          delimiter: DELIMITER_NAMES[csv.delimiter]?.() ?? csv.delimiter,
        })}
      </p>
    </div>
  )
}

/** Stands in for the rows scrolled out of view. */
function Spacer({ height }: { height: number }) {
  return (
    <tr aria-hidden>
      <td style={{ height }} />
    </tr>
  )
}

/** A cell's text, cut to the column's width. Selects the value in the editor. */
function CellButton({
  column,
  value,
  onClick,
  children,
}: {
  column: string
  value: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      className="block h-7 w-full truncate px-2 text-left"
      aria-label={m.flat_reveal({ column, value }).trim()}
      title={value || undefined}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
