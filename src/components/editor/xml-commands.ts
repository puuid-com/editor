import { EditorSelection } from '@codemirror/state'
import { docLanguage, docVars } from './language'
import { parseEditor } from './parse'
import { editorText } from './text'
import { notify } from '#/components/app/notice-store'
import { localName } from '#/lib/names'
import {
  camelCase,
  constantCase,
  kebabCase,
  pascalCase,
  snakeCase,
} from '#/lib/text-transforms'
import {
  attribute,
  attributesToChildren,
  childrenToAttributes,
  clearValues,
  pruneEmpty,
} from '#/lib/xml/bulk'
import {
  declareNamespace,
  dropAttribute,
  inspectNamespaces,
} from '#/lib/xml/namespaces'
import { parseXml } from '#/lib/xml/parse'
import { selectedElements } from '#/lib/xml/prefixes'
import {
  enclosing,
  expandRange,
  jumpToPair,
  matching,
  outermost,
} from '#/lib/xml/selection'
import {
  duplicate,
  moveElements,
  renameTags,
  toggleEmpty,
  uncomment,
  unwrap,
  wrap,
} from '#/lib/xml/structure'
import { m } from '#/paraglide/messages'
import type { EditorView } from '@codemirror/view'
import type { TextChange } from '#/lib/xml/edit'
import type { XmlRange } from '#/lib/xml/prefixes'

export const tagCases = [
  { label: m.transform_camel, apply: camelCase },
  { label: m.transform_pascal, apply: pascalCase },
  { label: m.transform_snake, apply: snakeCase },
  { label: m.transform_kebab, apply: kebabCase },
  { label: m.transform_constant, apply: constantCase },
  { label: m.transform_lower, apply: (s: string) => s.toLowerCase() },
  { label: m.transform_upper, apply: (s: string) => s.toUpperCase() },
]

export type XmlAction =
  | 'expand'
  | 'select'
  | 'jump'
  | 'inner'
  | 'missing'
  | 'rename'
  | 'case'
  | 'replace'
  | 'declare'
  | 'unused'
  | 'wrap'
  | 'unwrap'
  | 'toggle'
  | 'duplicate'
  | 'up'
  | 'down'
  | 'addAttr'
  | 'removeAttr'
  | 'clear'
  | 'prune'
  | 'toChildren'
  | 'toAttrs'
  | 'comment'
  | 'uncomment'

function selection(ranges: readonly XmlRange[]) {
  return EditorSelection.create(
    ranges.map(({ from, to }) => EditorSelection.range(from, to)),
  )
}

function select(view: EditorView, ranges: readonly XmlRange[]) {
  if (!ranges.length) return notify.info(m.xml_no_target())
  view.dispatch({
    selection: selection(ranges),
    scrollIntoView: true,
    userEvent: 'select.xml',
  })
}

/** One transaction for all cursors. Reject structural edits that would break
 * the document, e.g. wrapping just half a tag or unwrapping into two roots. */
export function runXml(
  view: EditorView,
  action: XmlAction,
  args: string[] = [],
) {
  const { state } = view
  if (state.facet(docLanguage) !== 'xml') return
  const { nodes, root, errors } = parseEditor(view)
  const { ranges } = state.selection
  const elements = selectedElements(nodes, ranges)
  const text = editorText(view)
  const [first, second] = args
  let edits: Array<TextChange> = []
  let selectionAfter: Array<XmlRange> = []
  switch (action) {
    case 'expand':
      return select(
        view,
        ranges.map((r) => expandRange(nodes, r)),
      )
    case 'select':
      return select(view, matching(nodes, elements))
    case 'jump':
      return select(
        view,
        ranges.map((r) => {
          const at = jumpToPair(nodes, r.head)
          return { from: at, to: at }
        }),
      )
    case 'inner':
      return select(
        view,
        ranges.flatMap((r) => {
          const el = enclosing(nodes, r)
          return el && el.closeFrom !== null
            ? [{ from: el.openTo, to: el.closeFrom }]
            : []
        }),
      )
    case 'missing': {
      const { missing } = inspectNamespaces(nodes)
      if (!missing.length) return notify.success(m.xml_no_missing())
      select(view, missing)
      return notify.info(m.xml_missing_count({ count: missing.length }))
    }
    case 'rename':
      edits = renameTags(matching(nodes, elements), () => first)
      break
    case 'case': {
      const transform = tagCases[Number(first)].apply
      edits = renameTags(elements, (name) => {
        const local = localName(name)
        return name.slice(0, name.length - local.length) + transform(local)
      })
      break
    }
    case 'replace':
      edits = renameTags(elements, (name) =>
        name.startsWith(first + ':') ? second + ':' + localName(name) : name,
      )
      break
    case 'declare': {
      // The missing-prefix command also selects attribute names.
      const targets = ranges.flatMap((r) => enclosing(nodes, r) ?? [])
      if (root)
        edits = declareNamespace(
          root,
          targets.length ? targets : elements,
          first,
          second,
        )
      break
    }
    case 'unused':
      edits = [...inspectNamespaces(nodes).unused].map((attr) =>
        dropAttribute(text, attr),
      )
      break
    case 'wrap':
    case 'comment':
      edits = wrap(text, nodes, ranges, action === 'wrap' ? first : null)
      break
    case 'uncomment':
      edits = uncomment(nodes, ranges)
      break
    case 'unwrap':
      edits = outermost(elements).flatMap((el) => unwrap(text, el))
      break
    case 'toggle':
      edits = elements.flatMap(toggleEmpty)
      break
    case 'duplicate':
      edits = outermost(elements).flatMap((el) => duplicate(text, el))
      break
    case 'up':
    case 'down': {
      const result = moveElements(text, nodes, elements, action === 'down')
      edits = result.changes
      selectionAfter = result.moved
      break
    }
    case 'addAttr':
    case 'removeAttr':
      edits = elements.flatMap((el) => attribute(text, el, first, second))
      break
    case 'clear':
      edits = outermost(elements).flatMap(clearValues)
      break
    case 'prune':
      edits = outermost(elements).flatMap((el) => pruneEmpty(text, el))
      break
    case 'toChildren':
      edits = elements.flatMap((el) => attributesToChildren(text, el))
      break
    case 'toAttrs':
      edits = elements.flatMap((el) => childrenToAttributes(text, el))
      break
  }
  if (errors.length) return notify.info(m.xml_fix_first())
  if (!edits.length) return notify.info(m.xml_no_target())
  const changes = state.changes(edits)
  const next = changes.apply(state.doc).toString()
  const parsed = parseXml(next, undefined, state.facet(docVars))
  if (parsed.errors.length || (root && !parsed.root && action !== 'comment'))
    return notify.info(m.xml_invalid_edit())
  // Keep each new comment selected so uncomment works immediately, even
  // when the original cursor was on an element boundary.
  if (action === 'comment') {
    changes.iterChangedRanges((_from, _to, from, to) =>
      selectionAfter.push({ from, to }),
    )
  }
  view.dispatch({
    changes,
    selection: selectionAfter.length ? selection(selectionAfter) : undefined,
    scrollIntoView: true,
    userEvent: 'input.xml',
  })
}
