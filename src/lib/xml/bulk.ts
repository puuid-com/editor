import { escapeAttr } from './entities'
import { declaration, dropAttribute } from './namespaces'
import { isElement } from './model'
import { indentation, removeLine } from './structure'
import type { XmlElement } from './model'
import type { TextChange } from './edit'

export function attribute(
  text: string,
  el: XmlElement,
  name: string,
  value?: string,
): Array<TextChange> {
  if (declaration(name)) return []
  const attr = el.attrs.find((a) => a.name === name)
  if (value === undefined) return attr ? [dropAttribute(text, attr)] : []
  if (attr) return []
  const at = el.attrs.at(-1)?.to ?? el.nameTo
  return [{ from: at, to: at, insert: ` ${name}="${escapeAttr(value)}"` }]
}

export function clearValues(el: XmlElement) {
  const changes: Array<TextChange> = []
  for (const attr of el.attrs) {
    if (declaration(attr.name) || attr.name.startsWith('xml:') || !attr.raw)
      continue
    changes.push({ from: attr.valueFrom, to: attr.valueTo, insert: '' })
  }
  for (const child of el.children) {
    if (isElement(child)) changes.push(...clearValues(child))
    else if (child.kind === 'text' && child.raw.trim())
      changes.push({ from: child.from, to: child.to, insert: '' })
    else if (child.kind === 'cdata')
      changes.push({ from: child.from + 9, to: child.to - 3, insert: '' })
  }
  return changes
}

/** A parent becomes removable only once all its content is removable. */
export function pruneEmpty(text: string, el: XmlElement) {
  const changes: Array<TextChange> = []
  function empty(element: XmlElement): boolean {
    const start = changes.length
    let keep = element.depth === 0 || element.attrs.length > 0
    for (const child of element.children) {
      if (isElement(child)) {
        if (!empty(child)) keep = true
      } else if (child.kind !== 'text' || child.raw.trim()) keep = true
    }
    if (keep) return false
    changes.length = start
    changes.push(removeLine(text, element))
    return true
  }
  empty(el)
  return changes
}

function mixed(el: XmlElement) {
  return el.children.some(
    (n) => n.kind === 'cdata' || (n.kind === 'text' && n.raw.trim()),
  )
}

/** Keep the raw entities when changing where an XML value is stored. */
export function attributesToChildren(text: string, el: XmlElement) {
  const changes: Array<TextChange> = []
  if (mixed(el)) return changes
  const tags: Array<string> = []
  for (const attr of el.attrs) {
    if (declaration(attr.name) || attr.name.startsWith('xml:')) continue
    changes.push(dropAttribute(text, attr))
    tags.push(
      `<${attr.name}>${attr.raw.replaceAll(']]>', ']]&gt;')}</${attr.name}>`,
    )
  }
  if (!tags.length) return changes
  const first = el.children.at(0)
  const gap =
    first?.kind === 'text' && first.raw.includes('\n') ? first.raw : ''
  const pad = indentation(text, el.from)
  const line =
    gap ||
    (el.selfClosing && pad !== null && text.includes('\n')
      ? '\n' + pad + (pad.includes('\t') ? '\t' : '  ')
      : '')
  const content = line + tags.join(line)
  if (el.selfClosing) {
    changes.push({
      from: el.openEndFrom,
      to: el.to,
      insert: '>' + content + (line ? '\n' + pad : '') + `</${el.name}>`,
    })
  } else {
    changes.push({ from: el.openTo, to: el.openTo, insert: content })
  }
  return changes
}

/** Repeated names and existing attributes cannot round-trip as one attribute. */
export function childrenToAttributes(text: string, el: XmlElement) {
  const changes: Array<TextChange> = []
  if (mixed(el)) return changes
  const seen = new Set(el.attrs.map((attr) => attr.name))
  const repeated = new Set<string>()
  for (const child of el.children) {
    if (!isElement(child)) continue
    if (seen.has(child.name)) repeated.add(child.name)
    seen.add(child.name)
  }
  let insert = ''
  for (const child of el.children) {
    if (
      !isElement(child) ||
      child.attrs.length ||
      repeated.has(child.name) ||
      declaration(child.name) ||
      child.name.startsWith('xml:') ||
      child.children.some((n) => n.kind !== 'text')
    )
      continue
    const raw =
      child.closeFrom === null ? '' : text.slice(child.openTo, child.closeFrom)
    const value = raw
      .replaceAll('"', '&quot;')
      .replaceAll('\n', '&#10;')
      .replaceAll('\t', '&#9;')
    insert += ` ${child.name}="${value}"`
    changes.push(removeLine(text, child))
  }
  const at = el.attrs.at(-1)?.to ?? el.nameTo
  if (insert) changes.push({ from: at, to: at, insert })
  return changes
}
