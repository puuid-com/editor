import { EditorSelection, Text } from '@codemirror/state'

import { notify } from '#/components/app/notice-store'
import {
  alternatingCase,
  camelCase,
  commaList,
  constantCase,
  decodeBase64,
  decodeUrl,
  encodeUrl,
  escapeJson,
  escapeXml,
  itemLines,
  joinLines,
  jsonArray,
  kebabCase,
  numberLines,
  pascalCase,
  removeAccents,
  removeBlankLines,
  reverseLines,
  sentenceCase,
  shuffleLines,
  slug,
  snakeCase,
  sortLines,
  sortLinesDescending,
  sqlIn,
  sqlLines,
  titleCase,
  trimLines,
  unescapeJson,
  unescapeXml,
  uniqueLines,
} from '#/lib/text-transforms'
import { diffChange } from '#/lib/xml/edit'
import { encodeBase64 } from '#/lib/zpl/base64'
import { m } from '#/paraglide/messages'
import type { EditorState, SelectionRange } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'

/**
 * What a transform changes. Each takes the selected text; with none, `words`
 * takes the word at the cursor and the rest take the whole file. `lines`
 * grows a selection to whole lines.
 */
type Scope = 'words' | 'lines' | 'list' | 'text'

export interface Transform {
  id: string
  label: () => string
  apply: (text: string) => string | null
  /** More words to find it by. */
  keywords?: () => string
  /** Comes out different every time, so a preview would be wrong. */
  random?: boolean
}

interface TransformGroup {
  scope: Scope
  heading: () => string
  transforms: Array<Transform>
}

export const transformGroups: Array<TransformGroup> = [
  {
    scope: 'words',
    heading: m.transform_case,
    transforms: [
      {
        id: 'uppercase',
        label: m.transform_upper,
        apply: (text) => text.toUpperCase(),
      },
      {
        id: 'lowercase',
        label: m.transform_lower,
        apply: (text) => text.toLowerCase(),
      },
      { id: 'title-case', label: m.transform_title, apply: titleCase },
      { id: 'sentence-case', label: m.transform_sentence, apply: sentenceCase },
      { id: 'camel-case', label: m.transform_camel, apply: camelCase },
      { id: 'pascal-case', label: m.transform_pascal, apply: pascalCase },
      { id: 'snake-case', label: m.transform_snake, apply: snakeCase },
      { id: 'constant-case', label: m.transform_constant, apply: constantCase },
      { id: 'kebab-case', label: m.transform_kebab, apply: kebabCase },
      { id: 'slug', label: m.transform_slug, apply: slug },
      { id: 'accents', label: m.transform_accents, apply: removeAccents },
      {
        id: 'alternating-case',
        label: m.transform_alternating,
        apply: alternatingCase,
      },
    ],
  },
  {
    scope: 'list',
    heading: m.transform_lists,
    transforms: [
      {
        id: 'sql-lines',
        label: m.transform_sql_lines,
        keywords: m.transform_sql_keywords,
        apply: sqlLines,
      },
      {
        id: 'sql-in',
        label: m.transform_sql_in,
        keywords: m.transform_sql_keywords,
        apply: sqlIn,
      },
      { id: 'comma-list', label: m.transform_commas, apply: commaList },
      { id: 'json-array', label: m.transform_json_array, apply: jsonArray },
      { id: 'item-lines', label: m.transform_item_lines, apply: itemLines },
    ],
  },
  {
    scope: 'lines',
    heading: m.transform_lines,
    transforms: [
      { id: 'sort-lines', label: m.transform_sort, apply: sortLines },
      {
        id: 'sort-lines-descending',
        label: m.transform_sort_descending,
        apply: sortLinesDescending,
      },
      { id: 'reverse-lines', label: m.transform_reverse, apply: reverseLines },
      {
        id: 'shuffle-lines',
        label: m.transform_shuffle,
        apply: shuffleLines,
        random: true,
      },
      { id: 'unique-lines', label: m.transform_unique, apply: uniqueLines },
      { id: 'blank-lines', label: m.transform_blank, apply: removeBlankLines },
      { id: 'trim-lines', label: m.transform_trim, apply: trimLines },
      { id: 'number-lines', label: m.transform_number, apply: numberLines },
      { id: 'join-lines', label: m.transform_join, apply: joinLines },
    ],
  },
  {
    scope: 'text',
    heading: m.transform_encoding,
    transforms: [
      {
        id: 'base64-encode',
        label: m.transform_base64_encode,
        apply: encodeBase64,
      },
      {
        id: 'base64-decode',
        label: m.transform_base64_decode,
        apply: decodeBase64,
      },
      { id: 'url-encode', label: m.transform_url_encode, apply: encodeUrl },
      { id: 'url-decode', label: m.transform_url_decode, apply: decodeUrl },
      { id: 'xml-escape', label: m.transform_xml_escape, apply: escapeXml },
      {
        id: 'xml-unescape',
        label: m.transform_xml_unescape,
        apply: unescapeXml,
      },
      { id: 'json-escape', label: m.transform_json_escape, apply: escapeJson },
      {
        id: 'json-unescape',
        label: m.transform_json_unescape,
        apply: unescapeJson,
      },
    ],
  },
]

export const hasSelection = (state: EditorState) =>
  state.selection.ranges.some((range) => !range.empty)

/** The end of a range without the line break it ends on, which stays put. */
const beforeBreak = ({ doc }: EditorState, from: number, to: number) =>
  to > from && doc.lineAt(to).from === to ? to - 1 : to

/** The ranges a transform would rewrite, in order and never overlapping. */
function targets(state: EditorState, scope: Scope): EditorSelection | null {
  const { ranges, mainIndex } = state.selection
  const grow = (range: SelectionRange) => {
    if (scope === 'words') return range.empty ? state.wordAt(range.head) : range
    if (range.empty) return null
    if (scope === 'text') return range
    const to = beforeBreak(state, range.from, range.to)
    return scope === 'list'
      ? EditorSelection.range(range.from, to)
      : EditorSelection.range(
          state.doc.lineAt(range.from).from,
          state.doc.lineAt(to).to,
        )
  }
  if (scope !== 'words' && !hasSelection(state)) {
    const end = state.doc.length
    const to = scope === 'text' ? end : beforeBreak(state, 0, end)
    return to > 0 ? EditorSelection.single(0, to) : null
  }
  const grown = ranges.map(grow)
  const kept = grown.filter((range) => range !== null)
  if (kept.length === 0) return null
  const main = grown[mainIndex]
  return EditorSelection.create(kept, main ? kept.indexOf(main) : 0)
}

/** Longer texts go without previews, which are made as the menu opens. */
const PREVIEW_LIMIT = 5000

/**
 * The start of what each transform would write, by id. Those with nothing to
 * change, such as a case with no word at the cursor, are left out.
 */
export function previewTransforms({ state }: EditorView) {
  const previews = new Map<string, string>()
  for (const { scope, transforms } of transformGroups) {
    const range = targets(state, scope)?.main
    if (!range) continue
    const short = range.to - range.from <= PREVIEW_LIMIT
    const text = short ? state.doc.sliceString(range.from, range.to) : ''
    for (const { id, apply, random } of transforms) {
      const result = short && !random ? apply(text) : null
      previews.set(
        id,
        (result ?? '')
          .slice(0, 80)
          .trim()
          .replace(/\s*\n\s*/g, ' ↵ '),
      )
    }
  }
  return previews
}

/** Rewrites the selected text, as one undo step, and keeps it selected. */
export function applyTransform(
  view: EditorView,
  { apply, label }: Transform,
  scope: Scope,
) {
  const { state } = view
  const selection = targets(state, scope)
  if (!selection) return
  const results = selection.ranges.map(({ from, to }) => {
    const before = state.doc.sliceString(from, to)
    return { from, to, before, after: apply(before)?.replace(/\r\n?/g, '\n') }
  })
  if (results.some(({ after }) => after === undefined)) {
    notify.error(m.transform_failed({ name: label() }))
    return
  }
  const changes = state.changes(
    results.flatMap(({ from, before, after = '' }) => {
      const change = diffChange(before, after)
      return change
        ? {
            from: from + change.from,
            to: from + change.to,
            insert: Text.of(change.insert.split('\n')),
          }
        : []
    }),
  )
  if (changes.empty) {
    notify.info(m.transform_unchanged())
    return
  }
  // The whole file isn't left selected: the cursor stays where it was.
  const keep = scope === 'words' || hasSelection(state)
  view.dispatch({
    changes,
    selection: keep
      ? EditorSelection.create(
          selection.ranges.map(({ from, to }) =>
            EditorSelection.range(
              changes.mapPos(from, -1),
              changes.mapPos(to, 1),
            ),
          ),
          selection.mainIndex,
        )
      : undefined,
    scrollIntoView: true,
    userEvent: 'input.transform',
  })
}
