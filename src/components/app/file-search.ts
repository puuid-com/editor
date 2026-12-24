import { isImageData } from '#/lib/image-file'
import type { FileLocation } from '#/lib/store/files'

/** A file to look through: one with its text at hand, or one to read from disk. */
export interface SearchEntry {
  id: string
  /** Its folders and name, as `Invoices/2026/order.xml`. */
  name: string
  /** The workspace's row for it, unless it's only on disk. */
  fileId?: string
  location?: FileLocation
  content?: string
  handle?: FileSystemFileHandle
}

export interface FileMatch {
  /** Where it starts in the editor, which counts any line break as one. */
  from: number
  length: number
  line: number
  /** What's around it on its line. */
  before: string
  /** The match, or the start of a long one, on its first line. */
  text: string
  after: string
}

export interface SearchGroup {
  id: string
  name: string
  fileId?: string
  location?: FileLocation
  hits: Array<FileMatch>
}

export interface SearchTerms {
  query: string
  matchCase: boolean
  wholeWord: boolean
  regexp: boolean
}

export type SearchMessage =
  /** What to look for from now on. The replies carry `run`. */
  | { run: number; terms: SearchTerms }
  /** Files that are new or changed, and the ids of those that left. */
  | { changed: Array<SearchEntry>; removed: Array<string> }

export interface SearchReply {
  run: number
  /** Each file's matches since the last reply; none for one that lost its own. */
  groups: Array<SearchGroup>
  pending: boolean
  /** Some files couldn't be read. */
  skipped: boolean
  /** There were more than `MATCH_LIMIT`. */
  limited: boolean
}

/** Far past what anyone reads, so that searching for "e" can't fill the memory. */
export const MATCH_LIMIT = 20_000

/** The most of a line kept on either side of a match. */
const BEFORE = 80
const AFTER = 160

export const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The terms as a pattern, or null for a regular expression that isn't one. */
export function searchPattern({
  query,
  matchCase,
  wholeWord,
  regexp,
}: SearchTerms) {
  const text = regexp ? `(?:${query})` : escapeRegExp(query)
  // Unlike \b, this keeps accented letters and combining marks in words.
  const word = '[\\p{L}\\p{N}\\p{M}_]'
  const source = wholeWord ? `(?<!${word})${text}(?!${word})` : text
  try {
    // Alone first: `a)(b` only reads as an expression inside the group.
    if (regexp) new RegExp(query, 'u')
    return new RegExp(source, matchCase ? 'gmu' : 'gimu')
  } catch {
    return null
  }
}

/** Every match in `content`, up to `limit`. */
function findMatches(content: string, pattern: RegExp, limit: number) {
  // As the editor holds it, so the offsets are its own.
  const text = content.includes('\r')
    ? content.replace(/\r\n?/g, '\n')
    : content
  const hits: Array<FileMatch> = []
  let line = 1
  let lineStart = 0
  let lineEnd = text.indexOf('\n')
  pattern.lastIndex = 0
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    const found = match[0]
    // An expression such as `x*` matches nothing between any two characters.
    if (!found) {
      pattern.lastIndex += (text.codePointAt(match.index) ?? 0) > 0xffff ? 2 : 1
      continue
    }
    if (hits.length === limit) return { hits, limited: true }
    const from = match.index
    while (lineEnd !== -1 && lineEnd < from) {
      line++
      lineStart = lineEnd + 1
      lineEnd = text.indexOf('\n', lineStart)
    }
    const end = lineEnd === -1 ? text.length : lineEnd
    const to = Math.min(from + found.length, Math.max(end, from))
    hits.push({
      from,
      length: found.length,
      line,
      before: text.slice(Math.max(lineStart, from - BEFORE), from),
      text: text.slice(from, Math.min(to, from + AFTER)),
      after: text.slice(to, Math.min(to + AFTER, end)),
    })
  }
  return { hits, limited: false }
}

/** An entry's text, or null when it has none to search. */
async function readEntry({ content, handle }: SearchEntry) {
  const text = content ?? (await (await handle?.getFile())?.text()) ?? ''
  return isImageData(text) ? null : text
}

/** Lets messages in, and in the desktop app, which has no worker, the page draw. */
const breathe = () => new Promise((resolve) => setTimeout(resolve))

/**
 * Answers messages with `send`. It keeps the files between them, so new terms
 * travel alone and an edit has just its own file searched again.
 */
export function searchResponder(send: (reply: SearchReply) => void) {
  const entries = new Map<string, SearchEntry>()
  const counts = new Map<string, number>()
  const unread = new Set<string>()
  let queue = new Set<string>()
  let pattern: RegExp | null = null
  let run = 0
  let total = 0
  let limited = false
  let working = false

  const setCount = (id: string, count: number) => {
    total += count - (counts.get(id) ?? 0)
    if (count) counts.set(id, count)
    else counts.delete(id)
  }

  /** Searches one file read as `text`; returns its matches if it has or had any. */
  const searchEntry = (entry: SearchEntry, text: string | null) => {
    const had = counts.has(entry.id)
    setCount(entry.id, 0)
    const found =
      text === null || !pattern
        ? { hits: [], limited: false }
        : findMatches(text, pattern, MATCH_LIMIT - total)
    if (found.limited) limited = true
    setCount(entry.id, found.hits.length)
    if (!found.hits.length && !had) return null
    const { id, name, fileId, location } = entry
    return { id, name, fileId, location, hits: found.hits }
  }

  const work = async () => {
    if (working) return
    working = true
    let groups: Array<SearchGroup> = []
    // The first matches go out right away, the next ones in batches.
    let sent = -Infinity
    let rested = performance.now()
    let current = run
    while (run >= 0) {
      if (current !== run) {
        current = run
        groups = []
        sent = -Infinity
      }
      const batch = [...queue].slice(0, 8)
      for (const id of batch) queue.delete(id)
      const read = await Promise.allSettled(
        batch.map(async (id) => {
          const entry = entries.get(id)
          return entry && { entry, text: await readEntry(entry) }
        }),
      )
      if (current !== run) continue
      for (const [index, result] of read.entries()) {
        const id = batch[index]
        if (result.status === 'rejected') unread.add(id)
        else unread.delete(id)
        const value = result.status === 'fulfilled' ? result.value : undefined
        // Edited or gone while it was read: that has it searched again.
        if (!value || entries.get(id) !== value.entry) continue
        const group = searchEntry(value.entry, value.text)
        if (group) groups.push(group)
      }
      if (limited) queue.clear()
      const pending = queue.size > 0
      if (!pending || (groups.length && performance.now() - sent >= 100)) {
        send({ run, groups, pending, skipped: unread.size > 0, limited })
        groups = []
        sent = performance.now()
      }
      if (!pending) break
      if (performance.now() - rested >= 50) {
        await breathe()
        rested = performance.now()
      }
    }
    working = false
  }

  return {
    receive: (message: SearchMessage) => {
      if ('terms' in message) {
        run = message.run
        pattern = searchPattern(message.terms)
        limited = false
        counts.clear()
        total = 0
        unread.clear()
        queue = new Set(entries.keys())
      } else {
        for (const id of message.removed) {
          entries.delete(id)
          setCount(id, 0)
          unread.delete(id)
          queue.delete(id)
        }
        for (const entry of message.changed) {
          entries.set(entry.id, entry)
          queue.add(entry.id)
        }
      }
      if (pattern) void work()
    },
    stop: () => {
      run = -1
      pattern = null
      queue.clear()
    },
  }
}
