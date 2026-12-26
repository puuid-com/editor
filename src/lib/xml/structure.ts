import { ancestorPaths } from './locate'
import { enclosing, outermost } from './selection'
import { childElements, isElement } from './model'
import { declaration, xmlName } from './namespaces'
import type { XmlElement, XmlNode } from './model'
import type { TextChange } from './edit'
import type { XmlRange } from './prefixes'

export function renameTags(
  elements: Array<XmlElement>,
  rename: (name: string) => string,
) {
  const changes: Array<TextChange> = []
  for (const el of elements) {
    const insert = rename(el.name)
    if (insert === el.name || !xmlName(insert)) continue
    changes.push({ from: el.nameFrom, to: el.nameTo, insert })
    if (el.closeNameFrom !== null && el.closeNameTo !== null)
      changes.push({ from: el.closeNameFrom, to: el.closeNameTo, insert })
  }
  return changes
}

export function toggleEmpty(el: XmlElement): Array<TextChange> {
  if (el.selfClosing) {
    const from = el.attrs.at(-1)?.to ?? el.nameTo
    return [{ from, to: el.to, insert: `></${el.name}>` }]
  }
  if (el.children.length || el.closeFrom === null) return []
  return [{ from: el.openEndFrom, to: el.to, insert: '/>' }]
}

export function indentation(text: string, pos: number) {
  const line = text.slice(text.lastIndexOf('\n', pos - 1) + 1, pos)
  return /^[\t ]*$/.test(line) ? line : null
}

function indentStep(text: string, pad: string) {
  if (pad.includes('\t')) return '\t'
  return /^[ \t]+(?=<)/m.exec(text)?.[0] ?? '  '
}

/** Include indentation and the line break only when nothing else shares the line. */
export function removeLine(text: string, range: XmlRange): TextChange {
  const pad = indentation(text, range.from)
  const { from, to } = range
  if (pad !== null && text[to] === '\n')
    return { from: from - pad.length, to: to + 1, insert: '' }
  return { from, to, insert: '' }
}

export function duplicate(text: string, el: XmlElement): Array<TextChange> {
  if (el.depth === 0) return []
  const pad = indentation(text, el.from)
  const gap = pad === null ? '' : '\n' + pad
  return [{ from: el.to, to: el.to, insert: gap + text.slice(el.from, el.to) }]
}

/** Never shift lines that may contain significant whitespace. */
function safeToIndent(el: XmlElement): boolean {
  return (
    !el.attrs.some((a) => a.raw.includes('\n') || a.name === 'xml:space') &&
    el.children.every((child) => {
      if (isElement(child)) return safeToIndent(child)
      return (
        !child.raw.includes('\n') ||
        (child.kind === 'text' && !child.raw.trim())
      )
    })
  )
}

export function unwrap(text: string, el: XmlElement): Array<TextChange> {
  if (el.closeFrom === null) return []
  // Move the wrapper's namespace bindings down to each child that inherits them.
  const declarations = el.attrs.filter((a) => declaration(a.name))
  let insert = ''
  let pos = el.openTo
  if (declarations.length) {
    for (const child of childElements(el)) {
      insert += text.slice(pos, child.nameTo)
      for (const attr of declarations) {
        if (!child.attrs.some((a) => a.name === attr.name))
          insert += ' ' + text.slice(attr.from, attr.to)
      }
      pos = child.nameTo
    }
  }
  insert += text.slice(pos, el.closeFrom)
  const pad = indentation(text, el.from)
  if (
    pad !== null &&
    insert.startsWith('\n') &&
    safeToIndent(el) &&
    insert.endsWith('\n' + pad) &&
    el.children.every(
      (child) =>
        child.kind === 'element' ||
        (child.kind === 'text' && !child.raw.trim()),
    )
  ) {
    const inner = insert.slice(1, -pad.length - 1)
    const extra = /^[ \t]*/.exec(inner)?.[0].slice(pad.length) ?? ''
    insert = inner
      .split('\n')
      .map((line, i) => {
        if (!line.startsWith(pad + extra)) return line
        return (i ? pad : '') + line.slice(pad.length + extra.length)
      })
      .join('\n')
  }
  return [{ from: el.from, to: el.to, insert }]
}

/** Use complete elements when only a name or a cursor is supplied. */
function blocks(
  text: string,
  nodes: Array<XmlNode>,
  ranges: readonly XmlRange[],
) {
  const result: Array<XmlRange> = []
  for (const range of ranges) {
    const el = enclosing(nodes, range)
    let { from, to } = range
    if (
      el &&
      (from === to ||
        to <= el.openTo ||
        (el.closeFrom !== null && from >= el.closeFrom))
    ) {
      from = el.from
      to = el.to
    }
    while (from < to && /\s/.test(text[from])) from++
    while (from < to && /\s/.test(text[to - 1])) to--
    if (from >= to) continue
    const previous = result.at(-1)
    if (previous && previous.to > from) {
      previous.from = Math.min(previous.from, from)
      previous.to = Math.max(previous.to, to)
    } else result.push({ from, to })
  }
  return result
}

export function wrap(
  text: string,
  nodes: Array<XmlNode>,
  ranges: readonly XmlRange[],
  tag: string | null,
) {
  const changes: Array<TextChange> = []
  for (const { from, to } of blocks(text, nodes, ranges)) {
    const content = text.slice(from, to)
    if (!tag) {
      if (!content.includes('--') && !content.endsWith('-'))
        changes.push({ from, to, insert: `<!--${content}-->` })
      continue
    }
    const pad = indentation(text, from)
    const region = enclosing(nodes, { from, to })
    const multiline =
      pad !== null &&
      region &&
      safeToIndent(region) &&
      content.startsWith('<') &&
      (text[to] === '\n' || content.includes('\n'))
    const step = multiline ? indentStep(text, pad) : ''
    const inner = multiline
      ? '\n' +
        (pad + content)
          .split('\n')
          .map((line) => step + line)
          .join('\n') +
        '\n' +
        pad
      : content
    changes.push({ from, to, insert: `<${tag}>${inner}</${tag}>` })
  }
  return changes
}

export function uncomment(nodes: Array<XmlNode>, ranges: readonly XmlRange[]) {
  const changes: Array<TextChange> = []
  function visit(level: Array<XmlNode>) {
    for (const n of level) {
      if (isElement(n)) visit(n.children)
      if (
        n.kind === 'comment' &&
        ranges.some((r) => r.from < n.to && r.to > n.from)
      )
        changes.push({ from: n.from, to: n.to, insert: n.raw.slice(4, -3) })
    }
  }
  visit(nodes)
  return changes
}

/** Swap a contiguous run with one sibling, keeping gaps at the same positions.
 * Do not move elements across comments or mixed text.
 */
export function moveElements(
  text: string,
  nodes: Array<XmlNode>,
  elements: Array<XmlElement>,
  down: boolean,
) {
  const selected = new Set(outermost(elements))
  const changes: Array<TextChange> = []
  const moved: Array<XmlRange> = []
  const ancestors = new Set<string>()
  for (const el of selected) {
    for (const path of ancestorPaths(el.path)) ancestors.add(path)
  }
  function visit(parent: XmlElement) {
    if (selected.has(parent)) return
    const children = childElements(parent)
    for (let i = 0; i < children.length; i++) {
      if (!selected.has(children[i])) {
        visit(children[i])
        continue
      }
      const start = i
      while (i + 1 < children.length && selected.has(children[i + 1])) i++
      const neighbor = children.at(down ? i + 1 : start - 1)
      if (!neighbor || (!down && start === 0) || ancestors.has(neighbor.path))
        continue
      const first = children[start]
      const last = children[i]
      const gap = down
        ? text.slice(last.to, neighbor.from)
        : text.slice(neighbor.to, first.from)
      if (gap.trim()) continue
      const run = text.slice(first.from, last.to)
      const other = text.slice(neighbor.from, neighbor.to)
      const from = down ? first.from : neighbor.from
      const to = down ? neighbor.to : last.to
      changes.push({
        from,
        to,
        insert: down ? other + gap + run : run + gap + other,
      })
      const at = down ? from + other.length + gap.length : from
      moved.push({ from: at, to: at + run.length })
    }
  }
  for (const node of nodes) if (isElement(node)) visit(node)
  return { changes, moved }
}
