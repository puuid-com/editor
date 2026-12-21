import { StreamLanguage, language } from '@codemirror/language'
import { Tag, tags } from '@lezer/highlight'
import type { EditorState, Extension } from '@codemirror/state'

import { delimiterOf, isSepLine } from '#/lib/csv/parse'

// Colours each column of a delimited file its own way, so a value can be
// followed down the rows. The colours start over after the last one.

export const csvColumnTags = Array.from({ length: 6 }, () => Tag.define())

const columnToken = (column: number) => `column${column % csvColumnTags.length}`

interface CsvTokenState {
  column: number
  /** Inside a quoted value, which can go on over several lines. */
  quoted: boolean
  /** At the start of a field, the only place a quote opens a value. */
  start: boolean
  firstLine: boolean
}

function csvLanguage(delimiter: string) {
  return StreamLanguage.define<CsvTokenState>({
    name: 'csv',
    startState: () => ({
      column: 0,
      quoted: false,
      start: true,
      firstLine: true,
    }),
    token(stream, state) {
      if (stream.sol() && !state.quoted) {
        state.column = 0
        state.start = true
        const first = state.firstLine
        state.firstLine = false
        if (first && isSepLine(stream.string)) {
          stream.skipToEnd()
          return 'comment'
        }
      }
      if (!state.quoted && stream.eat(delimiter)) {
        state.column++
        state.start = true
        return 'separator'
      }
      if (state.start && stream.eat('"')) state.quoted = true
      state.start = false
      while (state.quoted) {
        const char = stream.next()
        if (char === undefined) return columnToken(state.column)
        // A doubled quote is part of the value.
        if (char === '"' && !stream.eat('"')) state.quoted = false
      }
      stream.eatWhile((char) => char !== delimiter)
      return columnToken(state.column)
    },
    tokenTable: {
      separator: tags.separator,
      comment: tags.blockComment,
      ...Object.fromEntries(
        csvColumnTags.map((tag, column) => [columnToken(column), tag]),
      ),
    },
  })
}

const languages = new Map<string, StreamLanguage<CsvTokenState>>()

/** The language for the delimiter the document uses now. */
function languageFor(state: EditorState) {
  const { doc } = state
  // Only the first lines tell, and this runs on every edit.
  const sample = doc.sliceString(0, doc.line(Math.min(doc.lines, 25)).to)
  const delimiter = delimiterOf(sample)
  let found = languages.get(delimiter)
  if (!found) {
    found = csvLanguage(delimiter)
    languages.set(delimiter, found)
  }
  return found
}

export const csvSupport: Extension = language.compute(['doc'], languageFor)
