import { fromCsv, fromJson, fromTable, fromXml, inferTypes } from './data'
import { toTable } from './table'
import {
  writeCsv,
  writeJson,
  writeMarkdown,
  writeSql,
  writeXml,
  writeXmlRows,
} from './write'
import { parseCsv } from '#/lib/csv/parse'
import { parseJsonAst } from '#/lib/json/parse'
import { localName } from '#/lib/names'
import { parseXml } from '#/lib/xml/parse'
import type { Data, Table } from './data'
import type { DocLanguage, XmlError } from '#/lib/xml/model'

const TARGETS = ['json', 'csv', 'xml', 'sql', 'md'] as const
export type ConvertTarget = (typeof TARGETS)[number]

/** What a file can be written as, none when it holds no data to convert. */
export function convertTargets(language: DocLanguage) {
  return language === 'json' || language === 'xml' || language === 'csv'
    ? TARGETS.filter((target) => target !== language)
    : []
}

type Conversion =
  | {
      ok: true
      text: string
      /** The rows written, when the result is a table. */
      rows?: { count: number; name?: string }
    }
  /** With no error, there was nothing to convert. */
  | { ok: false; error?: XmlError }

interface Source {
  data?: Data
  /** The rows of a file that is already a table. */
  table?: Table
  error?: XmlError
}

function read(text: string, language: DocLanguage, vars: boolean): Source {
  if (language === 'csv') {
    const csv = parseCsv(text)
    return csv.rows.length > 0 ? { table: fromCsv(csv) } : {}
  }
  if (language === 'json') {
    const { value, errors } = parseJsonAst(text, vars)
    return { data: value ? fromJson(value) : undefined, error: errors.at(0) }
  }
  const { root, errors } = parseXml(text, undefined, vars)
  const data: Data | undefined = root
    ? { kind: 'object', entries: [[root.name, fromXml(root)]] }
    : undefined
  return { data, error: errors.at(0) }
}

/** The rows in XML, named without `@` and prefixes, and with their types. */
function xmlTable(data: Data): Table {
  const { name = '', columns, rows } = toTable(data)
  const clean = (tag: string) => localName(tag.replace(/^@/, ''))
  return inferTypes({
    name: clean(name),
    columns: columns.map((names) => names.map(clean)),
    rows,
  })
}

/**
 * Writes a JSON, XML or CSV file as another format. `name` is what its rows
 * are called when nothing in the file names them.
 */
export function convertDocument(
  text: string,
  from: DocLanguage,
  to: ConvertTarget,
  { name, vars = true }: { name: string; vars?: boolean },
): Conversion {
  const { data, table: rows, error } = read(text, from, vars)
  if (error) return { ok: false, error }
  if (to === 'json' || to === 'xml') {
    if (data)
      return {
        ok: true,
        text: to === 'json' ? writeJson(data) : writeXml(data, 'root', 'item'),
      }
    if (!rows) return { ok: false }
    return {
      ok: true,
      text: to === 'json' ? writeJson(fromTable(rows)) : writeXmlRows(rows),
    }
  }
  const table =
    rows ?? (data && (from === 'xml' ? xmlTable(data) : toTable(data)))
  if (!table?.rows.length || !table.columns.length) return { ok: false }
  const write = {
    csv: () => writeCsv(table),
    md: () => writeMarkdown(table),
    sql: () => writeSql(table, table.name || name),
  }
  return {
    ok: true,
    text: write[to](),
    rows: { count: table.rows.length, name: table.name },
  }
}
