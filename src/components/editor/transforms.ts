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
  removeDuplicates,
  reverseLines,
  sentenceCase,
  shuffleLines,
  slug,
  snakeCase,
  sortLines,
  sortLinesDescending,
  sqlIn,
  sqlList,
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
  /** A sample text and what it becomes, shown beside the name. */
  example: readonly [before: string, after: string]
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
        example: ['order total', 'ORDER TOTAL'],
        label: m.transform_upper,
        apply: (text) => text.toUpperCase(),
      },
      {
        id: 'lowercase',
        example: ['ORDER TOTAL', 'order total'],
        label: m.transform_lower,
        apply: (text) => text.toLowerCase(),
      },
      {
        id: 'title-case',
        example: ['order total', 'Order Total'],
        label: m.transform_title,
        apply: titleCase,
      },
      {
        id: 'sentence-case',
        example: ['IT SHIPPED. THANKS.', 'It shipped. Thanks.'],
        label: m.transform_sentence,
        apply: sentenceCase,
      },
      {
        id: 'camel-case',
        example: ['order_total', 'orderTotal'],
        label: m.transform_camel,
        apply: camelCase,
      },
      {
        id: 'pascal-case',
        example: ['order_total', 'OrderTotal'],
        label: m.transform_pascal,
        apply: pascalCase,
      },
      {
        id: 'snake-case',
        example: ['orderTotal', 'order_total'],
        label: m.transform_snake,
        apply: snakeCase,
      },
      {
        id: 'constant-case',
        example: ['orderTotal', 'ORDER_TOTAL'],
        label: m.transform_constant,
        apply: constantCase,
      },
      {
        id: 'kebab-case',
        example: ['orderTotal', 'order-total'],
        label: m.transform_kebab,
        apply: kebabCase,
      },
      {
        id: 'slug',
        example: ['L’été à Montréal', 'l-ete-a-montreal'],
        label: m.transform_slug,
        apply: slug,
      },
      {
        id: 'accents',
        example: ['Café Noël', 'Cafe Noel'],
        label: m.transform_accents,
        apply: removeAccents,
      },
      {
        id: 'alternating-case',
        example: ['so funny', 'sO fUnNy'],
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
        id: 'sql-list',
        example: ['A1\nB2', "'A1',\n'B2'"],
        label: m.transform_sql_list,
        keywords: m.transform_sql_keywords,
        apply: sqlList,
      },
      {
        id: 'sql-in',
        example: ['A1, B2', "IN ('A1', 'B2')"],
        label: m.transform_sql_in,
        keywords: m.transform_sql_keywords,
        apply: sqlIn,
      },
      {
        id: 'comma-list',
        example: ['A1\nB2', 'A1,\nB2'],
        label: m.transform_commas,
        apply: commaList,
      },
      {
        id: 'json-array',
        example: ['A1, B2', '["A1", "B2"]'],
        label: m.transform_json_array,
        apply: jsonArray,
      },
      {
        id: 'item-lines',
        example: ['A1, B2', 'A1\nB2'],
        label: m.transform_item_lines,
        apply: itemLines,
      },
      {
        id: 'remove-duplicates',
        example: ['A1, B2, A1', 'A1, B2'],
        label: m.transform_duplicates,
        keywords: m.transform_duplicates_keywords,
        apply: removeDuplicates,
      },
    ],
  },
  {
    scope: 'lines',
    heading: m.transform_lines,
    transforms: [
      {
        id: 'sort-lines',
        example: ['b\nc\na', 'a\nb\nc'],
        label: m.transform_sort,
        apply: sortLines,
      },
      {
        id: 'sort-lines-descending',
        example: ['b\nc\na', 'c\nb\na'],
        label: m.transform_sort_descending,
        apply: sortLinesDescending,
      },
      {
        id: 'reverse-lines',
        example: ['b\nc\na', 'a\nc\nb'],
        label: m.transform_reverse,
        apply: reverseLines,
      },
      {
        id: 'shuffle-lines',
        example: ['a\nb\nc', 'c\na\nb'],
        label: m.transform_shuffle,
        apply: shuffleLines,
      },
      {
        id: 'unique-lines',
        example: ['a\nb\na', 'a\nb'],
        label: m.transform_unique,
        apply: uniqueLines,
      },
      {
        id: 'blank-lines',
        example: ['a\n\nb', 'a\nb'],
        label: m.transform_blank,
        apply: removeBlankLines,
      },
      {
        id: 'trim-lines',
        example: ['  a  ', 'a'],
        label: m.transform_trim,
        apply: trimLines,
      },
      {
        id: 'number-lines',
        example: ['a\nb', '1. a\n2. b'],
        label: m.transform_number,
        apply: numberLines,
      },
      {
        id: 'join-lines',
        example: ['a\nb', 'a b'],
        label: m.transform_join,
        apply: joinLines,
      },
    ],
  },
  {
    scope: 'text',
    heading: m.transform_encoding,
    transforms: [
      {
        id: 'base64-encode',
        example: ['hello', 'aGVsbG8='],
        label: m.transform_base64_encode,
        apply: encodeBase64,
      },
      {
        id: 'base64-decode',
        example: ['aGVsbG8=', 'hello'],
        label: m.transform_base64_decode,
        apply: decodeBase64,
      },
      {
        id: 'url-encode',
        example: ['a b&c', 'a%20b%26c'],
        label: m.transform_url_encode,
        apply: encodeUrl,
      },
      {
        id: 'url-decode',
        example: ['a%20b%26c', 'a b&c'],
        label: m.transform_url_decode,
        apply: decodeUrl,
      },
      {
        id: 'xml-escape',
        example: ['a < b', 'a &lt; b'],
        label: m.transform_xml_escape,
        apply: escapeXml,
      },
      {
        id: 'xml-unescape',
        example: ['a &lt; b', 'a < b'],
        label: m.transform_xml_unescape,
        apply: unescapeXml,
      },
      {
        id: 'json-escape',
        example: ['say "hi"', 'say \\"hi\\"'],
        label: m.transform_json_escape,
        apply: escapeJson,
      },
      {
        id: 'json-unescape',
        example: ['say \\"hi\\"', 'say "hi"'],
        label: m.transform_json_unescape,
        apply: unescapeJson,
      },
    ],
  },
]

const hasSelection = (state: EditorState) =>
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

/** An example on one line, with its line breaks and outer spaces visible. */
export const exampleText = ({ example }: Transform) =>
  example
    .map((text) =>
      text
        .replace(/^ +| +$/gm, (spaces) => '·'.repeat(spaces.length))
        .replace(/\n+/g, (breaks) => ` ${'↵ '.repeat(breaks.length)}`),
    )
    .join(' → ')

/** Rewrites the selected text, as one undo step, and keeps it selected. */
export function applyTransform(
  view: EditorView,
  { apply, label }: Transform,
  scope: Scope,
) {
  const { state } = view
  const selection = targets(state, scope)
  if (!selection) {
    notify.info(m.transform_no_text())
    return
  }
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
