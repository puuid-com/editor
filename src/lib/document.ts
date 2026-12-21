// One entry point for language-specific work, so the editor, tree and
// actions treat XML and JSON files the same way.

import { imageMime, isImageData } from './image-file'
import { LANGUAGE_EXTENSIONS } from './languages'
import { isCsv, parseCsv } from './csv/parse'
import { isFlatFile, parseFlat } from './flat/parse'
import { setJsonValue } from './json/edit'
import { formatJson } from './json/format'
import { parseJson } from './json/parse'
import { defaultChanges } from './xml/defaults'
import { setText } from './xml/edit'
import { formatXml } from './xml/format'
import { parseXml } from './xml/parse'
import { formatSql } from './sql/format'
import type { DefaultRule } from './xml/defaults'
import type { TextChange } from './xml/edit'
import type { FormatOptions, FormatResult } from './xml/format'
import type { DocLanguage, XmlDocument, XmlElement } from './xml/model'

export type { DocLanguage }

const extensionPattern = (extensions: ReadonlyArray<string>) =>
  new RegExp(`(${extensions.map((ext) => `\\${ext}`).join('|')})$`, 'i')

const EXT = Object.fromEntries(
  Object.entries(LANGUAGE_EXTENSIONS).map(([language, extensions]) => [
    language,
    extensionPattern(extensions),
  ]),
) as Record<DocLanguage, RegExp>
const ZPL_START = /^\s*[\^~][A-Z][A-Z0-9@]/i
// A heading on the first line that has text.
const MD_START = /^\s*#{1,6}[ \t]+\S/
// A statement keyword first, after any leading comments.
const SQL_START =
  /^(\s*(--[^\n]*|\/\*[\s\S]*?\*\/))*\s*(select|with|insert|update|delete|merge|create|alter|drop|truncate)\b/i

/**
 * By extension, else by the content: JSON or XML by the first character, and
 * any other text as Markdown.
 */
export function languageOf(name: string, content: string): DocLanguage {
  if (isImageData(content) || (imageMime(name) && !/\.svg$/i.test(name)))
    return 'image'
  // Rows delimited with `|` can look like flat records, so the name decides.
  if (EXT.csv.test(name)) return 'csv'
  // A flat file is never valid XML or JSON, so its content beats the name.
  if (isFlatFile(content)) return 'flat'
  for (const language of ['zpl', 'json', 'xml', 'sql', 'md'] as const) {
    if (EXT[language].test(name)) return language
  }
  if (ZPL_START.test(content)) return 'zpl'
  // Labels are often saved as .txt; any other .txt file is plain text.
  if (EXT.txt.test(name)) return 'txt'
  if (SQL_START.test(content)) return 'sql'
  if (MD_START.test(content)) return 'md'
  if (/^\s*[[{]/.test(content)) return 'json'
  // Text that reads as neither JSON nor XML is taken as Markdown.
  return content.trim() === '' || /^\s*</.test(content) ? 'xml' : 'md'
}

/** The language `content` reads as on its own, or null when nothing gives it away. */
export function detectLanguage(content: string): DocLanguage | null {
  if (isFlatFile(content)) return 'flat'
  if (/^\s*[[{]/.test(content)) return 'json'
  if (/^\s*</.test(content)) return 'xml'
  if (ZPL_START.test(content)) return 'zpl'
  if (SQL_START.test(content)) return 'sql'
  if (MD_START.test(content)) return 'md'
  if (isCsv(content)) return 'csv'
  return null
}

/** A file name without the extension that gives its type. */
export function untypedName(name: string) {
  for (const ext of Object.values(EXT)) {
    const stem = name.replace(ext, '')
    if (stem !== name) return stem || name
  }
  return name
}

/** `name` with the extension of `language`, unless it already reads as one. */
export function typedName(name: string, language: DocLanguage) {
  return EXT[language].test(name)
    ? name
    : untypedName(name) + LANGUAGE_EXTENSIONS[language][0]
}

/** The name a file downloads under: its own, given its type's extension when it has none. */
export function downloadName(name: string, language: DocLanguage) {
  return /\.\w+$/.test(name) ? name : typedName(name, language)
}

/**
 * Languages with no elements: nothing to pin, highlight or give default
 * values. Their variables still work, as in every other text file.
 */
export function isPlain(language: DocLanguage) {
  return (
    language === 'csv' ||
    language === 'sql' ||
    language === 'zpl' ||
    language === 'md' ||
    language === 'txt' ||
    language === 'image'
  )
}

/** Every text file can hold `{{name}}` variables; only images can't. */
export function hasVariables(language: DocLanguage) {
  return language !== 'image'
}

/**
 * Languages the Format action rewrites. Fixed-width records are already
 * aligned, and delimited rows, ZPL and plain text are kept as written.
 */
export function canFormat(language: DocLanguage) {
  return (
    language === 'xml' ||
    language === 'json' ||
    language === 'sql' ||
    language === 'md'
  )
}

/** With `vars` off, placeholders are read as the text they are written as. */
export function parseDocument(
  text: string,
  language: DocLanguage,
  vars = true,
): XmlDocument {
  if (language === 'flat' || isPlain(language)) {
    return {
      language,
      nodes: [],
      root: null,
      errors: [],
      ...(language === 'flat' && { flat: parseFlat(text) }),
      ...(language === 'csv' && { csv: parseCsv(text) }),
    }
  }
  return language === 'json'
    ? parseJson(text, vars)
    : parseXml(text, undefined, vars)
}

export function formatDocument(
  text: string,
  language: DocLanguage,
  options: FormatOptions,
): FormatResult {
  // Markdown formats on its own, with Prettier, in the editor's actions.
  if (language === 'sql')
    return { ok: true, text: formatSql(text, '\t', options.vars ?? true) }
  if (!canFormat(language)) return { ok: true, text }
  return language === 'json'
    ? formatJson(text, options)
    : formatXml(text, options)
}

export function setValue(el: XmlElement, value: string): Array<TextChange> {
  return el.json ? setJsonValue(el, value) : setText(el, value)
}

export function documentDefaults(
  doc: XmlDocument,
  rules: ReadonlyArray<DefaultRule>,
) {
  return defaultChanges(doc.nodes, rules, setValue)
}

export const MIME_TYPES: Record<DocLanguage, string> = {
  xml: 'application/xml',
  json: 'application/json',
  flat: 'text/plain',
  csv: 'text/csv',
  sql: 'application/sql',
  zpl: 'application/octet-stream',
  md: 'text/markdown',
  txt: 'text/plain',
  image: 'application/octet-stream',
}
