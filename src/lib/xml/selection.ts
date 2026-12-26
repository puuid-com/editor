import { allElements, elementAt } from './locate'
import { isElement } from './model'
import type { XmlElement, XmlNode } from './model'
import type { XmlRange } from './prefixes'

/** The element enclosing the entire range, including its delimiters. */
export function enclosing(nodes: Array<XmlNode>, range: XmlRange) {
  if (range.from === range.to) return elementAt(nodes, range.from)
  let current: XmlElement | null = null
  let level = nodes
  for (;;) {
    const next = level.find(
      (n) => isElement(n) && n.from <= range.from && n.to >= range.to,
    )
    if (!next || !isElement(next)) return current
    current = next
    level = next.children
  }
}

/** Keep independent roots of the selection, e.g. to duplicate a subtree once. */
export function outermost(elements: Array<XmlElement>) {
  let end = -1
  return elements.filter((el) => {
    if (el.from < end) return false
    end = el.to
    return true
  })
}

export function matching(nodes: Array<XmlNode>, elements: Array<XmlElement>) {
  const names = new Set(outermost(elements).map((el) => el.name))
  return allElements(nodes).filter((el) => names.has(el.name))
}

/** Growing from a value selects its contents, its element, then each ancestor. */
export function expandRange(nodes: Array<XmlNode>, range: XmlRange): XmlRange {
  const el = enclosing(nodes, range)
  if (!el) return range
  if (range.from === el.from && range.to === el.to) {
    return enclosing(nodes, { from: el.from - 1, to: el.to }) ?? range
  }
  for (const attr of el.attrs) {
    if (
      range.from >= attr.valueFrom &&
      range.to <= attr.valueTo &&
      range.to - range.from < attr.valueTo - attr.valueFrom
    )
      return { from: attr.valueFrom, to: attr.valueTo }
  }
  if (
    el.closeFrom !== null &&
    range.from >= el.openTo &&
    range.to <= el.closeFrom &&
    range.to - range.from < el.closeFrom - el.openTo
  )
    return { from: el.openTo, to: el.closeFrom }
  return el
}

export function jumpToPair(nodes: Array<XmlNode>, pos: number) {
  const el = elementAt(nodes, pos)
  if (!el || el.closeNameFrom === null || el.closeFrom === null) return pos
  return pos >= el.closeFrom ? el.nameFrom : el.closeNameFrom
}
