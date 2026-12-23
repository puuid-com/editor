import { describe, expect, it, vi } from 'vitest'

import type { SearchMessage, SearchReply, SearchTerms } from './file-search'
import { createSearchSession } from './search-session'

const terms = (query: string, regexp = false): SearchTerms => ({
  query,
  matchCase: false,
  wholeWord: false,
  regexp,
})
const a = { id: 'a', name: 'a', content: 'one' }
const b = { id: 'b', name: 'b', content: 'one' }

function setup() {
  const messages: Array<SearchMessage> = []
  const stop = vi.fn()
  let reply: (reply: SearchReply) => void = () => {}
  let fail = () => {}
  const start = vi.fn((onReply: typeof reply, onError: () => void) => {
    reply = onReply
    fail = onError
    return { send: (message: SearchMessage) => messages.push(message), stop }
  })
  const session = createSearchSession(start)
  return {
    session,
    start,
    stop,
    messages,
    fail: () => fail(),
    answer: (run: number, ids: Array<string>, pending = false) =>
      reply({
        run,
        pending,
        skipped: false,
        limited: false,
        groups: ids.map((id) => ({
          id,
          name: id,
          hits: [
            { from: 0, length: 3, line: 1, before: '', text: 'one', after: '' },
          ],
        })),
      }),
    ids: () => [...session.results.state.groups.keys()],
  }
}

describe('search session', () => {
  it('sends the files once, then only new terms and changed files', () => {
    const { session, messages, answer } = setup()
    session.update([a, b], terms('one'))
    answer(1, ['a', 'b'])
    session.update([{ ...a }, b], terms('on'))
    answer(2, ['a'])
    const edited = { ...b, content: 'two' }
    session.update([edited], terms('on'))
    expect(messages).toEqual([
      { changed: [a, b], removed: [] },
      { run: 1, terms: terms('one') },
      { run: 2, terms: terms('on') },
      { changed: [edited], removed: ['a'] },
    ])
  })

  it('keeps the last results until the next ones are in, and ignores late ones', () => {
    const { session, answer, ids } = setup()
    session.update([a, b], terms('one'))
    answer(1, ['a'], true)
    answer(1, ['b'])
    expect(ids()).toEqual(['a', 'b'])
    session.update([a, b], terms('on'))
    expect(ids()).toEqual(['a', 'b'])
    expect(session.results.state.pending).toBe(true)
    answer(1, ['a'])
    expect(session.results.state.pending).toBe(true)
    answer(2, ['b'])
    expect(ids()).toEqual(['b'])
  })

  it('starts over when the last search is still busy, such as on a slow expression', () => {
    const { session, start, stop, messages } = setup()
    session.update([a], terms('(o+)+$', true))
    session.update([a], terms('one'))
    expect(stop).toHaveBeenCalledOnce()
    expect(start).toHaveBeenCalledTimes(2)
    expect(messages.slice(2)).toEqual([
      { changed: [a], removed: [] },
      { run: 2, terms: terms('one') },
    ])
  })

  it('clears without anything valid to look for, and recovers from a failure', () => {
    const { session, start, answer, fail, ids } = setup()
    session.update([a], terms('one'))
    answer(1, ['a'])
    session.update([a], terms('(', true))
    expect(ids()).toEqual([])
    session.update([a], terms('one'))
    fail()
    expect(session.results.state.failed).toBe(true)
    session.update([a], terms('one'))
    answer(3, ['a'])
    expect(start).toHaveBeenCalledTimes(3)
    expect(session.results.state).toMatchObject({ failed: false })
    expect(ids()).toEqual(['a'])
  })
})
