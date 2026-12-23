import type { FileMatch, SearchGroup } from './file-search'

/** A line of the results: a file, or one of its matches. */
export type SearchRow =
  | { key: string; group: SearchGroup; hit: null; open: boolean }
  | { key: string; group: SearchGroup; hit: FileMatch }

export function searchRows(
  groups: ReadonlyArray<SearchGroup>,
  folded: ReadonlySet<string>,
) {
  const rows: Array<SearchRow> = []
  for (const group of groups) {
    const open = !folded.has(group.id)
    rows.push({ key: group.id, group, hit: null, open })
    if (!open) continue
    for (const hit of group.hits)
      rows.push({ key: `${group.id}:${hit.from}`, group, hit })
  }
  return rows
}

type RowAction =
  | { type: 'focus'; index: number }
  | { type: 'fold' | 'unfold' | 'open' }
  /** Past the top, back to the field. */
  | { type: 'field' }

/** What a key does on the row at `index`, as in the file tree. */
export function searchRowAction(
  rows: ReadonlyArray<SearchRow>,
  index: number,
  key: string,
): RowAction | null {
  const row = rows.at(index)
  if (!row) return null
  const file = row.hit === null
  switch (key) {
    case 'ArrowDown':
      return { type: 'focus', index: Math.min(index + 1, rows.length - 1) }
    case 'ArrowUp':
      return index ? { type: 'focus', index: index - 1 } : { type: 'field' }
    case 'Home':
      return { type: 'focus', index: 0 }
    case 'End':
      return { type: 'focus', index: rows.length - 1 }
    case 'ArrowLeft':
      if (!file)
        return {
          type: 'focus',
          index: rows.findIndex((other) => other.key === row.group.id),
        }
      return row.open ? { type: 'fold' } : null
    case 'ArrowRight':
      if (!file) return null
      return row.open ? { type: 'focus', index: index + 1 } : { type: 'unfold' }
    case 'Enter':
    case ' ':
      return { type: file ? (row.open ? 'fold' : 'unfold') : 'open' }
  }
  return null
}

/** The text before a match, cut so the match itself stays in sight. */
export function leadIn(before: string, room: number) {
  const text = before.trimStart()
  return text.length > room ? `…${text.slice(-room)}` : text
}
