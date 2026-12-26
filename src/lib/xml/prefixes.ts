import { allElements, elementAt } from './locate'
import type { TextChange } from './edit'
import type { XmlElement, XmlNode } from './model'

/** Tag prefixes in use, as `soap` for `<soap:Body>`, with how many tags have each. */
export function tagPrefixes(nodes: Array<XmlNode>) {
  const counts = new Map<string, number>()
  for (const el of allElements(nodes)) {
    const prefix = prefixOf(el.name)
    if (prefix) counts.set(prefix, (counts.get(prefix) ?? 0) + 1)
  }
  return [...counts].map(([prefix, count]) => ({ prefix, count }))
}

/**
 * Renames `<prefix:Body>` to `<Body>`, open and close tags alike. Other
 * prefixes, attributes and `xmlns:` declarations stay as written.
 */
export function removePrefix(nodes: Array<XmlNode>, prefix: string) {
  return changePrefixes(allElements(nodes), null, prefix)
}

/** A typed namespace prefix, accepting an optional trailing colon. */
export function readPrefix(input: string) {
  const prefix = input.trim().replace(/:$/, '')
  return /^[\p{L}_][\p{L}\p{N}\p{M}_.·-]*$/u.test(prefix) && prefix !== 'xmlns'
    ? prefix
    : null
}

export interface XmlRange {
  from: number
  to: number
}

// CodeMirror orders ranges and merges overlaps. Find the first selection
// ending after the name starts, even for thousands of "select all matches".
function overlaps(spans: readonly XmlRange[], from: number, to: number) {
  let lo = 0
  let hi = spans.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (spans[mid].to <= from) lo = mid + 1
    else hi = mid
  }
  return lo < spans.length && spans[lo].from < to
}

export function prefixSelection(
  nodes: Array<XmlNode>,
  ranges: readonly XmlRange[],
  prefix: string | null,
) {
  return changePrefixes(selectedElements(nodes, ranges), prefix)
}

/** A selection can touch either name. Each bare cursor picks one element. */
export function selectedElements(
  nodes: Array<XmlNode>,
  ranges: readonly XmlRange[],
) {
  const selected = new Set<XmlElement>()
  const spans = ranges.filter(({ from, to }) => from !== to)
  for (const { from, to } of ranges) {
    if (from !== to) continue
    const el = elementAt(nodes, from)
    if (el) selected.add(el)
  }
  if (spans.length) {
    for (const el of allElements(nodes)) {
      if (
        overlaps(spans, el.nameFrom, el.nameTo) ||
        (el.closeNameFrom !== null &&
          el.closeNameTo !== null &&
          overlaps(spans, el.closeNameFrom, el.closeNameTo))
      )
        selected.add(el)
    }
  }
  return [...selected].sort((a, b) => a.from - b.from)
}

function changePrefixes(
  elements: Iterable<XmlElement>,
  prefix: string | null,
  removeOnly?: string,
) {
  const changes: Array<TextChange> = []
  let count = 0
  for (const el of elements) {
    const current = prefixOf(el.name)
    if (!el.name || Boolean(prefix) === Boolean(current)) continue
    if (removeOnly !== undefined && current !== removeOnly) continue
    count++
    const cut = current ? current.length + 1 : 0
    const insert = prefix ? `${prefix}:` : ''
    for (const from of [el.nameFrom, el.closeNameFrom]) {
      if (from !== null) changes.push({ from, to: from + cut, insert })
    }
  }
  return { changes, count }
}

function prefixOf(name: string) {
  const colon = name.indexOf(':')
  return colon > 0 ? name.slice(0, colon) : ''
}
