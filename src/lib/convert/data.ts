import { csvFields } from '#/lib/csv/parse'
import { localName } from '#/lib/names'
import { isElement, leafValue } from '#/lib/xml/model'
import type { CsvFile } from '#/lib/csv/parse'
import type { JsonValue } from '#/lib/json/parse'
import type { XmlElement } from '#/lib/xml/model'

// What a file holds, whatever it was written as. XML attributes are entries
// named `@name`, text beside them is `#text`, and tags that repeat are a list.

export interface Scalar {
  /** `var` is a variable standing where JSON wants a value, such as `<<id>>`. */
  kind: 'text' | 'number' | 'boolean' | 'null' | 'var'
  /** Text decoded, anything else as it was written. */
  text: string
}

export type Data =
  | Scalar
  | { kind: 'object'; entries: Array<[name: string, value: Data]> }
  | { kind: 'list'; items: Array<Data> }

export interface Table {
  /** What the file calls its rows, if it does. */
  name?: string
  /** Each column's name, by level: `customer`, `name`. */
  columns: Array<Array<string>>
  rows: Array<Array<Scalar>>
}

export const NULL: Scalar = { kind: 'null', text: 'null' }
const textOf = (text: string): Scalar => ({ kind: 'text', text })

export const isScalar = (data: Data): data is Scalar =>
  data.kind !== 'object' && data.kind !== 'list'

export function fromJson(value: JsonValue): Data {
  if (value.type === 'object')
    return {
      kind: 'object',
      entries: value.members.map((member) => [
        member.key,
        member.value ? fromJson(member.value) : NULL,
      ]),
    }
  if (value.type === 'array')
    return { kind: 'list', items: value.items.map(fromJson) }
  return value.type === 'string'
    ? textOf(value.value)
    : { kind: value.type, text: value.raw }
}

/** Without the line breaks and indentation that only lay the file out. */
const trimLayout = (text: string) =>
  /^\s*\n|\n\s*$/.test(text) ? text.trim() : text

export function fromXml(el: XmlElement): Data {
  if (el.attrs.some((a) => localName(a.name) === 'nil' && a.value === 'true'))
    return NULL
  const entries = new Map<string, Data>()
  for (const { name, value } of el.attrs) entries.set(`@${name}`, textOf(value))
  const repeated = new Map<string, Array<Data>>()
  for (const child of el.children) {
    if (!isElement(child)) continue
    const data = fromXml(child)
    const same = repeated.get(child.name)
    if (same) {
      same.push(data)
      entries.set(child.name, { kind: 'list', items: same })
    } else {
      repeated.set(child.name, [data])
      entries.set(child.name, data)
    }
  }
  const text = trimLayout(leafValue(el))
  if (entries.size === 0) return textOf(text)
  if (text.trim()) entries.set('#text', textOf(text))
  return { kind: 'object', entries: [...entries] }
}

/** `names` with `_2`, `_3`… after the ones already taken. */
export function uniqueNames(names: ReadonlyArray<string>) {
  const taken = new Set<string>()
  return names.map((name) => {
    let free = name
    for (let i = 2; taken.has(free); i++) free = `${name}_${i}`
    taken.add(free)
    return free
  })
}

/** An empty cell has no value, unless it is written as `""`. */
export function fromCsv(csv: CsvFile): Table {
  const header = csv.header
    ? csvFields(csv.text, csv.header, csv.delimiter)
    : []
  const names = Array.from(
    { length: csv.width },
    (_, i) => header.at(i)?.value.trim() || `column_${i + 1}`,
  )
  const rows = csv.rows.map((row) => {
    const cells = csvFields(csv.text, row, csv.delimiter).map((field) =>
      field.value === '' && field.start === field.from
        ? NULL
        : textOf(field.value),
    )
    while (cells.length < csv.width) cells.push(NULL)
    return cells
  })
  return inferTypes({
    columns: uniqueNames(names).map((name) => [name]),
    rows,
  })
}

// Codes with a leading zero, and more digits than a number keeps, are text.
const NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/
const MAX_DIGITS = 15
const isNumber = (text: string) =>
  NUMBER.test(text) && text.replace(/\D/g, '').length <= MAX_DIGITS
const isBoolean = (text: string) => text === 'true' || text === 'false'

/**
 * Reads the text of formats that have no types as numbers or booleans, a
 * whole column at a time: one code among them that isn't a number, and they
 * all stay text.
 */
export function inferTypes(table: Table): Table {
  const kinds = table.columns.map((_, col) => {
    const every = (test: (text: string) => boolean) => {
      let found = false
      for (const { [col]: cell } of table.rows) {
        if (cell.kind === 'null' || cell.text === '') continue
        if (cell.kind !== 'text' || !test(cell.text)) return false
        found = true
      }
      return found
    }
    if (every(isNumber)) return 'number'
    return every(isBoolean) ? 'boolean' : null
  })
  const rows = table.rows.map((row) =>
    row.map((cell, col): Scalar => {
      const kind = kinds[col]
      if (!kind || cell.kind !== 'text') return cell
      return cell.text === '' ? NULL : { kind, text: cell.text }
    }),
  )
  return { ...table, rows }
}

/** One object per row. */
export function fromTable({ columns, rows }: Table): Data {
  return {
    kind: 'list',
    items: rows.map((row) => ({
      kind: 'object',
      entries: row.map((cell, i) => [columns[i].join('.'), cell]),
    })),
  }
}
