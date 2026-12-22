import { isScalar, NULL } from './data'
import { writeInline } from './write'
import type { Data, Scalar, Table } from './data'

interface Records {
  name?: string
  items: Array<Data>
}

/**
 * What the rows of a table are: the longest list of objects that isn't inside
 * another list, else the whole file as one row, out of what only wraps it.
 */
function findRecords(data: Data): Records {
  let best: Records | null = null
  const queue: Array<{ name?: string; node: Data }> = [{ node: data }]
  for (const { name, node } of queue) {
    if (node.kind === 'object') {
      for (const [key, value] of node.entries)
        if (!isScalar(value)) queue.push({ name: key, node: value })
    } else if (
      node.kind === 'list' &&
      node.items.length > (best?.items.length ?? 0) &&
      node.items.some((item) => item.kind === 'object')
    ) {
      best = { name, items: node.items }
    }
  }
  if (best) return best
  let name: string | undefined
  let node = data
  while (node.kind === 'object') {
    const inner = node.entries.filter(([key]) => !key.startsWith('@'))
    if (inner.length !== 1 || isScalar(inner[0][1])) break
    ;[[name, node]] = inner
  }
  return { name, items: node.kind === 'list' ? node.items : [node] }
}

/** Lays data out as rows, with a column for every value nested in them. */
export function toTable(data: Data): Table {
  const { name: records, items } = findRecords(data)
  const indexes = new Map<string, number>()
  const columns: Array<Array<string>> = []
  const rows = items.map((item) => {
    const row: Array<Scalar> = []
    const set = (names: Array<string>, value: Scalar) => {
      const key = JSON.stringify(names)
      let index = indexes.get(key)
      if (index === undefined) {
        index = columns.length
        indexes.set(key, index)
        columns.push(names)
      }
      row[index] = value
    }
    const fill = (node: Data, names: Array<string>) => {
      if (node.kind === 'object' && node.entries.length > 0) {
        for (const [name, value] of node.entries) {
          // The text beside attributes is the element's own value.
          if (name === '#text') fill(value, names)
          else if (!/^@xmlns(?::|$)/.test(name)) fill(value, [...names, name])
        }
      } else if (node.kind === 'list' && names.length === 0) {
        node.items.forEach((cell, i) => fill(cell, [`column_${i + 1}`]))
      } else {
        // A list inside a row stays in one cell, as JSON.
        const cell: Scalar = isScalar(node)
          ? node
          : { kind: 'text', text: writeInline(node) }
        set(names.length > 0 ? names : ['value'], cell)
      }
    }
    fill(item, [])
    return row
  })
  return {
    name: records,
    columns,
    rows: rows.map((row) => columns.map((_, i) => row.at(i) ?? NULL)),
  }
}
