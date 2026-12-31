import { fromTable, isScalar, uniqueNames } from './data'
import { formatTable } from '#/lib/markdown-table'
import { formatSql, isSqlKeyword } from '#/lib/sql/format'
import { escapeAttr, escapeText } from '#/lib/xml/entities'
import type { Data, Scalar, Table } from './data'

/* ---------------- JSON ---------------- */

const jsonScalar = ({ kind, text }: Scalar) =>
  kind === 'text' ? JSON.stringify(text) : text

/** JSON on one line. */
export function writeInline(data: Data): string {
  if (isScalar(data)) return jsonScalar(data)
  return data.kind === 'list'
    ? `[${data.items.map(writeInline).join(',')}]`
    : `{${data.entries
        .map(([name, value]) => `${JSON.stringify(name)}:${writeInline(value)}`)
        .join(',')}}`
}

/** JSON laid out as Format does. */
export function writeJson(data: Data): string {
  const write = (node: Data, pad: string): string => {
    if (isScalar(node)) return jsonScalar(node)
    const inner = `${pad}  `
    const lines =
      node.kind === 'list'
        ? node.items.map((item) => write(item, inner))
        : node.entries.map(
            ([name, value]) =>
              `${JSON.stringify(name)}: ${write(value, inner)}`,
          )
    const [open, close] = node.kind === 'list' ? '[]' : '{}'
    return lines.length === 0
      ? open + close
      : `${open}\n${inner}${lines.join(`,\n${inner}`)}\n${pad}${close}`
  }
  return `${write(data, '')}\n`
}

/* ---------------- XML ---------------- */

const XML_NAME = /^[\p{L}_][\p{L}\p{N}_.-]*(?::[\p{L}_][\p{L}\p{N}_.-]*)?$/u

/** `name` as a tag can have it: `Order ID` is `Order_ID`. */
function xmlName(name: string) {
  if (XML_NAME.test(name)) return name
  const clean = name.replace(/[^\p{L}\p{N}_.-]+/gu, '_')
  return /^[\p{L}_]/u.test(clean) ? clean : `_${clean}`
}

// XML has no way to write these, even escaped.
// eslint-disable-next-line no-control-regex
const NOT_XML = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g
const xmlText = ({ kind, text }: Scalar) =>
  kind === 'null' ? '' : text.replace(NOT_XML, '')

/** XML laid out as Format does. Entries named `@name` become attributes. */
export function writeXml(data: Data, root: string, item: string): string {
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>']
  // Rows repeat the same few names.
  const tags = new Map<string, string>()
  const tagOf = (name: string) => {
    const known = tags.get(name)
    if (known !== undefined) return known
    const tag = xmlName(name)
    tags.set(name, tag)
    return tag
  }
  const write = (node: Data, name: string, pad: string) => {
    const tag = tagOf(name)
    let attrs = ''
    let value = ''
    let children: Array<[string, Data]> = []
    if (isScalar(node)) value = escapeText(xmlText(node))
    else if (node.kind === 'list')
      children = node.items.map((entry) => [item, entry])
    else
      for (const [key, entry] of node.entries) {
        if (isScalar(entry) && /^@./.test(key))
          attrs += ` ${tagOf(key.slice(1))}="${escapeAttr(xmlText(entry))}"`
        else if (isScalar(entry) && key === '#text')
          value = escapeText(xmlText(entry))
        else if (entry.kind === 'list')
          for (const one of entry.items) children.push([key, one])
        else children.push([key, entry])
      }
    if (children.length === 0) {
      lines.push(
        value === ''
          ? `${pad}<${tag}${attrs} />`
          : `${pad}<${tag}${attrs}>${value}</${tag}>`,
      )
      return
    }
    lines.push(`${pad}<${tag}${attrs}>${value}`)
    for (const [key, child] of children) write(child, key, `${pad}  `)
    lines.push(`${pad}</${tag}>`)
  }
  // An object with one entry names the root itself.
  const only =
    data.kind === 'object' && data.entries.length === 1 ? data.entries[0] : null
  if (only && only[1].kind !== 'list' && !/^[@#]/.test(only[0]))
    write(only[1], only[0], '')
  else write(data, root, '')
  return `${lines.join('\n')}\n`
}

/** A table as XML: `<rows>` holding one `<row>` each. */
export const writeXmlRows = (table: Table) =>
  writeXml(fromTable(table), 'rows', 'row')

/* ---------------- Tables ---------------- */

/** The column names, with `join` between the levels of nested ones. */
const columnNames = ({ columns }: Table, join: string) =>
  uniqueNames(columns.map((names) => names.join(join)))

const plain = ({ kind, text }: Scalar) => (kind === 'null' ? '' : text)

const csvCell = (text: string) =>
  /[",\r\n]|^\s|\s$/.test(text) ? `"${text.replaceAll('"', '""')}"` : text

export function writeCsv(table: Table): string {
  const rows = [columnNames(table, '.'), ...table.rows.map((r) => r.map(plain))]
  // A row that is one empty value would read as a blank line.
  return rows.map((row) => `${row.map(csvCell).join(',') || '""'}\n`).join('')
}

const markdownCell = (text: string) =>
  text
    .replaceAll('|', '\\|')
    // What would start an HTML tag, but not a `<<name>>` variable.
    .replace(/(?<!<)<(?=[a-z/!?])/gi, '\\<')
    .replace(/\r?\n/g, '<br>')
    .trim()

/** A Markdown table, with columns of numbers on the right. */
export function writeMarkdown(table: Table): string {
  const numeric = table.columns.map(
    (_, col) =>
      table.rows.some((row) => row[col].kind === 'number') &&
      table.rows.every((row) => /^(?:number|null)$/.test(row[col].kind)),
  )
  const lines = formatTable({
    prefix: '',
    aligns: numeric.map((is) => (is ? 'right' : null)),
    rows: [
      columnNames(table, '.').map(markdownCell),
      ...table.rows.map((row) => row.map((cell) => markdownCell(plain(cell)))),
    ],
  })
  return `${lines.join('\n')}\n`
}

/** Reserved in most databases, on top of what Format capitalizes. */
const RESERVED = /^(?:check|current|default|grant|user)$/i

/** Quoted when it is reserved or has more than letters, digits and `_`. */
const sqlName = (name: string) =>
  /^[a-z_]\w*$/i.test(name) && !isSqlKeyword(name) && !RESERVED.test(name)
    ? name
    : `"${name.replaceAll('"', '""')}"`

function sqlValue({ kind, text }: Scalar) {
  if (kind === 'text') return `'${text.replaceAll("'", "''")}'`
  return kind === 'null' || kind === 'boolean' ? text.toUpperCase() : text
}

/** The most rows SQL Server takes in one INSERT. */
const SQL_ROWS = 1000

/** INSERT statements laid out as Format does. */
export function writeSql(table: Table, name: string): string {
  const columns = columnNames(table, '_').map(sqlName).join(', ')
  const tableName = name.replace(/[^\p{L}\p{N}_]+/gu, '_') || 'rows'
  const insert = `INSERT INTO ${sqlName(tableName)} (${columns}) VALUES`
  // Many rows take a line each already, so only the columns may need more.
  const head = formatSql(insert)
  const statements: Array<string> = []
  for (let i = 0; i < table.rows.length; i += SQL_ROWS) {
    const rows = table.rows
      .slice(i, i + SQL_ROWS)
      .map((row) => `(${row.map(sqlValue).join(', ')})`)
    statements.push(
      rows.length === 1
        ? formatSql(`${insert} ${rows[0]};\n`)
        : `${head}\n${rows.join(',\n')};\n`,
    )
  }
  return statements.join('\n')
}
