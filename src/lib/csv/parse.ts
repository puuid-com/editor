// Delimited files (CSV, TSV and the like), read as RFC 4180 has them: one
// record a line, with quotes around a value that holds the delimiter, a line
// break or, doubled, a quote. Offsets match CodeMirror's, like the XML model.

export interface CsvRow {
  /** 1-based line number the row starts on; quoted values can span lines. */
  line: number
  from: number
  to: number
  /** How many fields it has. */
  width: number
}

export interface CsvField {
  /** Without its quotes. */
  value: string
  /** Where the field starts, its opening quote included. */
  start: number
  /** The value's range, inside the quotes. */
  from: number
  to: number
}

export interface CsvFile {
  text: string
  delimiter: string
  /** The first row, when it names the columns. */
  header: CsvRow | null
  /** Every other row that isn't blank. */
  rows: Array<CsvRow>
  /** Most fields in any row. */
  width: number
}

/**
 * Delimiters told apart from the content. When several split the rows as
 * evenly, the first wins: a comma is also the decimal mark of files that
 * delimit with something else.
 */
const DELIMITERS = ['\t', ';', '|', ','] as const

/** How many lines give the delimiter away. */
const SAMPLE_LINES = 20

/** Excel's own first line, `sep=;`, which names the delimiter. */
const SEP_LINE = /^sep=(.)\r?$/i

const QUOTE = 34
const NEWLINE = 10

/** Where the field starting at `at` ends: at a delimiter, a line's end or the text's. */
function fieldEnd(text: string, at: number, delimiter: number) {
  let end = at
  if (text.charCodeAt(end) === QUOTE) {
    end++
    for (;;) {
      const quote = text.indexOf('"', end)
      if (quote === -1) return text.length
      end = quote + 1
      if (text.charCodeAt(end) !== QUOTE) break
      end++
    }
  }
  while (end < text.length) {
    const code = text.charCodeAt(end)
    if (code === delimiter || code === NEWLINE) break
    end++
  }
  return end
}

/** `to` without the carriage return of a Windows line ending. */
function trimReturn(text: string, from: number, to: number) {
  return to > from && text.charCodeAt(to - 1) === 13 ? to - 1 : to
}

/** The rows of `text` from `start` on, blank lines left out. */
function readRows(text: string, delimiter: string, start = 0, firstLine = 1) {
  const code = delimiter.charCodeAt(0)
  const rows: Array<CsvRow> = []
  let line = firstLine
  let from = start
  while (from < text.length) {
    let width = 1
    let end = fieldEnd(text, from, code)
    while (end < text.length && text.charCodeAt(end) === code) {
      width++
      end = fieldEnd(text, end + 1, code)
    }
    const to = trimReturn(text, from, end)
    if (width > 1 || text.slice(from, to).trim() !== '')
      rows.push({ line, from, to, width })
    let newline = text.indexOf('\n', from)
    while (newline !== -1 && newline <= end) {
      line++
      newline = text.indexOf('\n', newline + 1)
    }
    from = end + 1
  }
  return rows
}

/** The first lines of `text`, for the delimiter to be read from. */
function sampleOf(text: string) {
  let end = -1
  for (let i = 0; i < SAMPLE_LINES; i++) {
    end = text.indexOf('\n', end + 1)
    if (end === -1) return text
  }
  return text.slice(0, end)
}

/** How many rows of `rows` have the most common width, one field aside. */
function agreement(rows: ReadonlyArray<CsvRow>) {
  const counts = new Map<number, number>()
  for (const { width } of rows)
    if (width > 1) counts.set(width, (counts.get(width) ?? 0) + 1)
  return Math.max(0, ...counts.values())
}

/** The delimiter that splits the first lines of `text` most evenly, or a comma. */
export function delimiterOf(text: string) {
  const sample = sampleOf(text)
  const named = SEP_LINE.exec(sample.split('\n', 1)[0])
  if (named) return named[1]
  let best = ','
  let most = 0
  for (const delimiter of DELIMITERS) {
    const rows = agreement(readRows(sample, delimiter))
    if (rows <= most) continue
    best = delimiter
    most = rows
  }
  return best
}

/** The line `sep=;` on its own, which is not one of the rows. */
export function isSepLine(line: string) {
  return SEP_LINE.test(line)
}

/**
 * Whether `text` reads as delimited on its own, with no file name to say so.
 * Prose has commas too, so every row has to have as many fields, all named in
 * the first one, and none can follow its comma with a space.
 */
export function isCsv(text: string) {
  const sample = sampleOf(text)
  const delimiter = delimiterOf(sample)
  if (isSepLine(sample.split('\n', 1)[0])) return true
  const rows = readRows(sample, delimiter)
  if (rows.length < 2 || rows[0].width < 2) return false
  // The sample can cut the last row short, inside a quoted value.
  const whole = sample.length < text.length ? rows.slice(0, -1) : rows
  return (
    whole.every((row) => row.width === rows[0].width) &&
    csvFields(sample, rows[0], delimiter).every((f) => f.value.trim()) &&
    (delimiter !== ',' ||
      whole.every((row) =>
        csvFields(sample, row, delimiter).every((f) => !/^\s/.test(f.value)),
      ))
  )
}

/** Whether a field is one quoted value, every quote inside it doubled. */
function isQuoted(raw: string) {
  return (
    raw.length > 1 &&
    raw.startsWith('"') &&
    raw.endsWith('"') &&
    !raw.slice(1, -1).replaceAll('""', '').includes('"')
  )
}

/** The fields of one row. */
export function csvFields(
  text: string,
  row: CsvRow,
  delimiter: string,
): Array<CsvField> {
  const code = delimiter.charCodeAt(0)
  const fields: Array<CsvField> = []
  let start = row.from
  for (let i = 0; i < row.width; i++) {
    const end = Math.min(fieldEnd(text, start, code), row.to)
    const raw = text.slice(start, end)
    fields.push(
      isQuoted(raw)
        ? {
            value: raw.slice(1, -1).replaceAll('""', '"'),
            start,
            from: start + 1,
            to: end - 1,
          }
        : { value: raw, start, from: start, to: end },
    )
    start = end + 1
  }
  return fields
}

/** A number, date or time, which is data. A year alone can name a column. */
function isData(value: string) {
  const text = value.trim()
  return (
    /\d/.test(text) &&
    /^[-+$€£]?[\d\s.,:/%TZ-]+[$€£]?$/.test(text) &&
    !/^(19|20)\d\d$/.test(text)
  )
}

export function parseCsv(text: string): CsvFile {
  const delimiter = delimiterOf(text)
  const newline = text.indexOf('\n')
  const firstEnd = newline === -1 ? text.length : newline
  const all = isSepLine(text.slice(0, firstEnd))
    ? readRows(text, delimiter, firstEnd + 1, 2)
    : readRows(text, delimiter)
  const first = all.at(0)
  const named =
    !!first &&
    !csvFields(text, first, delimiter).some((field) => isData(field.value))
  return {
    text,
    delimiter,
    header: named ? first : null,
    rows: named ? all.slice(1) : all,
    width: all.reduce((most, row) => Math.max(most, row.width), 0),
  }
}
