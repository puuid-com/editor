import { isImageData } from '#/lib/image-file'
import type { FileLocation } from '#/lib/store/files'

export interface SearchFile {
  id: string
  name: string
  content: string
  location?: FileLocation
}

export interface DiskSearchFile {
  id: string
  name: string
  location: FileLocation
  handle: FileSystemFileHandle
}

export interface SearchSources {
  files: Array<SearchFile>
  disk: Array<DiskSearchFile>
}

export interface FileMatch {
  fileId: string
  location?: FileLocation
  from: number
  line: number
  before: string
  text: string
  after: string
}

export const FILE_LIMIT = 20
export const TOTAL_LIMIT = 100

export interface SearchTerms {
  query: string
  matchCase: boolean
  wholeWord: boolean
}

export interface SearchResults {
  groups: Array<{ id: string; name: string; hits: Array<FileMatch> }>
  count: number
  limited: boolean
}

/** Match the original text so case folding never shifts editor offsets. */
function searchPattern({ query, matchCase, wholeWord }: SearchTerms) {
  const literal = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  // Unlike \b, this keeps accented letters and combining marks in words.
  const word = '[\\p{L}\\p{N}\\p{M}_]'
  const source = wholeWord ? `(?<!${word})${literal}(?!${word})` : literal
  return new RegExp(source, matchCase ? 'gu' : 'giu')
}

/** Append a batch to the same bounded result set throughout a search. */
function addMatches(
  results: SearchResults,
  pattern: RegExp,
  files: ReadonlyArray<SearchFile>,
) {
  for (const file of files) {
    const content = file.content
    pattern.lastIndex = 0
    let match = pattern.exec(content)
    if (!match) continue
    const breaks = /\r\n?|\n/g
    const hits: Array<FileMatch> = []
    let line = 1
    let lineStart = 0
    let crlfCount = 0
    let nextBreak = breaks.exec(content)
    do {
      if (results.count === TOTAL_LIMIT) {
        results.limited = true
        return
      }
      if (hits.length === FILE_LIMIT) {
        results.limited = true
        break
      }
      const from = match.index
      while (nextBreak && nextBreak.index < from) {
        line++
        lineStart = breaks.lastIndex
        // CodeMirror counts a CRLF on disk as one character.
        crlfCount += nextBreak[0].length - 1
        nextBreak = breaks.exec(content)
      }
      const text = match[0]
      const to = from + text.length
      const before = content.slice(Math.max(lineStart, from - 28), from)
      const after = content.slice(
        to,
        Math.min(to + 64, nextBreak?.index ?? content.length),
      )
      if (!hits.length)
        results.groups.push({ id: file.id, name: file.name, hits })
      hits.push({
        fileId: file.id,
        location: file.location,
        from: from - crlfCount,
        line,
        before,
        text,
        after,
      })
      results.count++
    } while ((match = pattern.exec(content)))
  }
}

export interface SearchReply extends SearchTerms {
  results: SearchResults
  pending: boolean
  skipped: boolean
}

/** Search live browser text first, then read a bounded batch of disk files at a time. */
export async function searchWorkspace(
  { files, disk }: SearchSources,
  terms: SearchTerms,
  send: (reply: SearchReply) => void,
  cancelled: () => boolean,
) {
  if (!terms.query) return
  const pattern = searchPattern(terms)
  const results: SearchResults = { groups: [], count: 0, limited: false }
  addMatches(results, pattern, files)
  let skipped = false
  const publish = (pending: boolean) =>
    send({
      ...terms,
      results,
      pending,
      skipped,
    })
  // Browser edits are available immediately. Read disk files in small batches
  // and drop obsolete searches at the next I/O boundary.
  let lastUpdate = performance.now()
  if (disk.length && results.count < TOTAL_LIMIT) publish(true)
  for (let i = 0; i < disk.length; i += 4) {
    if (results.count === TOTAL_LIMIT) {
      results.limited = true
      break
    }
    const batch = await Promise.allSettled(
      disk.slice(i, i + 4).map(async ({ handle, ...file }) => ({
        ...file,
        content: await (await handle.getFile()).text(),
      })),
    )
    if (cancelled()) return
    const readable: Array<SearchFile> = []
    for (const result of batch) {
      if (result.status === 'rejected') skipped = true
      else if (!isImageData(result.value.content)) readable.push(result.value)
    }
    const before = results.count
    addMatches(results, pattern, readable)
    if (results.count > before && performance.now() - lastUpdate >= 100) {
      publish(true)
      lastUpdate = performance.now()
    }
  }
  publish(false)
}

/**
 * Answers messages with `send`: new text to look through, then each search of
 * it. A message drops the search before it.
 */
export function searchResponder(send: (reply: SearchReply) => void) {
  let sources: SearchSources = { files: [], disk: [] }
  let generation = 0
  return (message: SearchSources | SearchTerms) => {
    const current = ++generation
    if ('files' in message) sources = message
    else
      void searchWorkspace(sources, message, send, () => current !== generation)
  }
}
