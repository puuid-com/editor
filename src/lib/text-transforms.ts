import { base64ToBytes } from './base64'
import { decodeEntities, escapeText } from './xml/entities'

// What the command menu can do to a piece of text. A transform that can't read
// the text, such as decoding what isn't base64, returns null.

const capitalize = (word: string) =>
  word.replace(/^./u, (first) => first.toUpperCase())

/** `XMLHttpRequest_id` as `XML`, `Http`, `Request`, `id`. */
function wordsOf(name: string) {
  return name
    .replace(/(?<=\p{L})['’](?=\p{L})/gu, '')
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
    .split(/[ _-]+/)
}

/**
 * Rewrites every name in the text, leaving line breaks and punctuation alone:
 * a list of columns stays a list. Words separated by spaces are one name.
 */
const renamer =
  (join: (words: Array<string>) => string) =>
  (text: string): string =>
    text.replace(
      /[\p{L}\p{N}](?:[\p{L}\p{M}\p{N}]|[ _-]+(?=[\p{L}\p{N}])|(?<=\p{L})['’](?=\p{L}))*/gu,
      (name) => join(wordsOf(name)),
    )

export const camelCase = renamer((words) =>
  words
    .map((word, i) =>
      i === 0 ? word.toLowerCase() : capitalize(word.toLowerCase()),
    )
    .join(''),
)
export const pascalCase = renamer((words) =>
  words.map((word) => capitalize(word.toLowerCase())).join(''),
)
export const snakeCase = renamer((words) => words.join('_').toLowerCase())
export const constantCase = renamer((words) => words.join('_').toUpperCase())
export const kebabCase = renamer((words) => words.join('-').toLowerCase())

export const titleCase = (text: string) =>
  text.replace(/\p{L}[\p{L}\p{M}\p{N}'’]*/gu, (word) =>
    capitalize(word.toLowerCase()),
  )

/** Capitals only where a line or a sentence starts. */
export const sentenceCase = (text: string) =>
  text
    .toLowerCase()
    .replace(/(?:^|[.!?]\s+)[^\p{L}\p{N}\n]*\p{L}/gmu, (start) =>
      start.toUpperCase(),
    )

export function alternatingCase(text: string) {
  let count = 0
  return text.replace(/\p{L}/gu, (letter) =>
    count++ % 2 ? letter.toUpperCase() : letter.toLowerCase(),
  )
}

export const removeAccents = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .replaceAll('œ', 'oe')
    .replaceAll('Œ', 'OE')
    .replaceAll('æ', 'ae')
    .replaceAll('Æ', 'AE')

/** Each line as the end of a web address: `L’été 2026` is `l-ete-2026`. */
export const slug = (text: string) =>
  removeAccents(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\n]+/gu, '-')
    .replace(/^-|-$/gm, '')

/* ---------------- Lines ---------------- */

const byLine =
  (change: (lines: Array<string>) => Array<string>) => (text: string) =>
    change(text.split('\n')).join('\n')

// Numbers by value, so 9 comes before 10.
const { compare } = new Intl.Collator(undefined, { numeric: true })

export const sortLines = byLine((lines) => lines.sort(compare))
export const sortLinesDescending = byLine((lines) =>
  lines.sort((a, b) => compare(b, a)),
)
export const reverseLines = byLine((lines) => lines.reverse())
export const uniqueLines = byLine((lines) => [...new Set(lines)])
export const removeBlankLines = byLine((lines) =>
  lines.filter((line) => line.trim()),
)
export const trimLines = byLine((lines) => lines.map((line) => line.trim()))
export const numberLines = byLine((lines) =>
  lines.map((line, i) => `${i + 1}. ${line}`),
)
export const shuffleLines = byLine((lines) => {
  for (let i = lines.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[lines[i], lines[j]] = [lines[j], lines[i]]
  }
  return lines
})
/** Brackets on their own lines close up around what they hold. */
export const joinLines = (text: string) =>
  trimLines(removeBlankLines(text))
    .replace(/(?<=[([])\n|\n(?=[)\]])/g, '')
    .replaceAll('\n', ' ')

/* ---------------- Lists ---------------- */

const QUOTED = `'(?:[^']|'')*'|"(?:[^"\\\\]|\\\\.)*"`
const QUOTED_LIST = new RegExp(
  `^(?:${QUOTED})(?:\\s*[,;\\t]\\s*(?:${QUOTED}))*$`,
)
const ITEM = new RegExp(`\\s*(?:${QUOTED})\\s*(?=[,;\\t]|$)|[^,;\\t]+`, 'g')
/** Numbers and UUIDs, the only values split where there are just spaces. */
const ID = /^(?:\d+|[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})$/i

function unquote(item: string) {
  if (/^'(?:[^']|'')*'$/.test(item))
    return item.slice(1, -1).replaceAll("''", "'")
  if (!/^"(?:[^"\\]|\\.)*"$/.test(item)) return item
  try {
    return String(JSON.parse(item))
  } catch {
    return item.slice(1, -1)
  }
}

function splitLine(line: string) {
  const ids = line.split(/\s+/)
  return ids.every((id) => ID.test(id)) ? ids : (line.match(ITEM) ?? [])
}

/**
 * The values in a list, by the line they're on: one per line, or on a single
 * line between commas, semicolons or tabs. Reads what the list transforms
 * write too, so any of them can follow another.
 */
export function listRows(text: string): Array<Array<string>> {
  const list =
    /^\s*(?:in\s*)?\(([^()]*)\)\s*$/i.exec(text)?.[1] ??
    /^\s*\[([^[\]]*)\]\s*$/.exec(text)?.[1] ??
    text
  const lines = list
    .split('\n')
    .map((line) => line.trim().replace(/\s*[,;]$/, ''))
    .filter(Boolean)
  return lines
    .map((line) =>
      lines.length === 1 || QUOTED_LIST.test(line) ? splitLine(line) : [line],
    )
    .map((row) => row.map((item) => unquote(item.trim())).filter(Boolean))
    .filter((row) => row.length > 0)
}

/**
 * Writes each value with commas between them, on the lines they came on.
 * Brackets around more than one line get their own, with the values indented.
 */
const listed =
  (write: (item: string) => string, open = '', close = '') =>
  (text: string): string => {
    const lines = listRows(text).map((row) => row.map(write).join(', '))
    if (lines.length === 0) return text
    return open && lines.length > 1
      ? `${open}\n\t${lines.join(',\n\t')}\n${close}`
      : open + lines.join(',\n') + close
  }

const sqlString = (value: string) => `'${value.replaceAll("'", "''")}'`

export const sqlList = listed(sqlString)
export const sqlIn = listed(sqlString, 'IN (', ')')
export const commaList = listed((item) => item)
export const jsonArray = listed((item) => JSON.stringify(item), '[', ']')
export const itemLines = (text: string) =>
  listRows(text).flat().join('\n') || text

/* ---------------- Encoding ---------------- */

const attempt =
  (decode: (text: string) => string) =>
  (text: string): string | null => {
    try {
      return decode(text)
    } catch {
      return null
    }
  }

export const decodeBase64 = attempt((text) =>
  new TextDecoder('utf-8', { fatal: true }).decode(
    base64ToBytes(text.replaceAll('-', '+').replaceAll('_', '/')),
  ),
)
export const encodeUrl = attempt(encodeURIComponent)
export const decodeUrl = attempt(decodeURIComponent)
export const escapeXml = (text: string) =>
  escapeText(text).replaceAll('"', '&quot;')
export const unescapeXml = decodeEntities
export const escapeJson = (text: string) => JSON.stringify(text).slice(1, -1)
export const unescapeJson = attempt((text) =>
  String(
    JSON.parse(
      `"${text
        .replace(/^"([\s\S]*)"$/, '$1')
        .replaceAll('\n', '\\n')
        .replaceAll('\t', '\\t')}"`,
    ),
  ),
)
