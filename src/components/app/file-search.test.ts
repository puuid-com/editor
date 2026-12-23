import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'

import { MATCH_LIMIT, searchPattern, searchResponder } from './file-search'
import type {
  SearchEntry,
  SearchGroup,
  SearchReply,
  SearchTerms,
} from './file-search'
import { fileFilter, searchEntries, searchFolderQuery } from './search-folders'
import { fakeFolder } from '#/test/fake-fs'

const file = (id: string, content: string) => ({ id, name: id, content })

const terms = (
  query: string,
  options: Partial<SearchTerms> = {},
): SearchTerms => ({
  query,
  matchCase: false,
  wholeWord: false,
  regexp: false,
  ...options,
})

/** A search that has the results its replies add up to. */
function startSearch(entries: Array<SearchEntry>) {
  const replies: Array<SearchReply> = []
  const groups = new Map<string, SearchGroup>()
  const { receive, stop } = searchResponder((reply) => {
    replies.push(reply)
    for (const group of reply.groups) groups.set(group.id, group)
  })
  receive({ changed: entries, removed: [] })
  let run = 0
  return {
    receive,
    stop,
    replies,
    groups,
    find: async (query: SearchTerms) => {
      groups.clear()
      receive({ run: ++run, terms: query })
      await vi.waitFor(() =>
        expect(replies.at(-1)).toMatchObject({ run, pending: false }),
      )
      return [...groups.values()]
    },
  }
}

const find = (
  entries: Array<SearchEntry>,
  query: string,
  options?: Partial<SearchTerms>,
) => startSearch(entries).find(terms(query, options))

const texts = (groups: Array<SearchGroup>) =>
  groups.flatMap((group) => group.hits.map((hit) => hit.text))

describe('file content matches', () => {
  it('groups literal matches and uses editor offsets for CRLF and CR files', async () => {
    const groups = await find(
      [file('a.xml', 'İ\r\n<X.Y/>\r<x.y/>'), file('b.json', '{"x.y":1}')],
      'x.y',
    )
    expect(
      groups.map((g) => g.hits.map((h) => [h.from, h.line, h.text])),
    ).toEqual([
      [
        [3, 2, 'X.Y'],
        [10, 3, 'x.y'],
      ],
      [[2, 1, 'x.y']],
    ])
    expect(groups[0].hits[0]).toMatchObject({ before: '<', after: '/>' })
  })

  it('honours case, whitespace and regexp punctuation', async () => {
    const files = [file('a', 'a [a.*] [A.*]')]
    expect(texts(await find(files, ' [A.*]', { matchCase: true }))).toEqual([
      ' [A.*]',
    ])
    expect(await find(files, 'absent')).toEqual([])
  })

  it('matches whole words across scripts and keeps the original case and offsets', async () => {
    const files = [
      file('a', 'id² éid id_2 userId id界 id\u0301\r\n<ID>id</ID>'),
    ]
    const [group] = await find(files, 'id', { wholeWord: true })
    expect(texts([group])).toEqual(['ID', 'id', 'ID'])
    expect(group.hits[0]).toMatchObject({
      line: 2,
      from: files[0].content.indexOf('ID') - 1,
    })
    expect(
      texts(await find(files, 'id', { wholeWord: true, matchCase: true })),
    ).toEqual(['id'])
  })

  it('treats punctuation in whole words as literal text', async () => {
    const files = [file('a', 'a.b a-b xa.b a.bc (A.B)')]
    expect(texts(await find(files, 'a.b', { wholeWord: true }))).toEqual([
      'a.b',
      'A.B',
    ])
  })

  it('reads regular expressions, by line, and skips matches of nothing', async () => {
    const files = [file('a', 'id=1\r\nid=22\r\n  id=x')]
    const regexp = { regexp: true }
    expect(texts(await find(files, '^id=\\d+$', regexp))).toEqual([
      'id=1',
      'id=22',
    ])
    expect(texts(await find(files, '2*', regexp))).toEqual(['22'])
    expect(
      texts(await find(files, '1|22', { regexp: true, wholeWord: true })),
    ).toEqual(['1', '22'])
    // Over two lines: shown by its first, selected whole.
    const [group] = await find(files, '1\\nid', regexp)
    expect(group.hits).toMatchObject([
      { from: 3, length: 4, line: 1, text: '1', after: '' },
    ])
  })

  it('tells an expression that isn’t one', () => {
    for (const query of ['(', '[a', 'a)(b'])
      expect(searchPattern(terms(query, { regexp: true }))).toBeNull()
    expect(searchPattern(terms('('))).not.toBeNull()
  })

  it('lists every match, up to a limit it owns up to', async () => {
    const many = [file('a', 'x'.repeat(5000)), file('b', 'x')]
    const search = startSearch(many)
    expect(texts(await search.find(terms('x')))).toHaveLength(5001)
    expect(search.replies.at(-1)?.limited).toBe(false)
    search.receive({
      changed: [file('c', 'x'.repeat(MATCH_LIMIT))],
      removed: [],
    })
    expect(texts(await search.find(terms('x')))).toHaveLength(MATCH_LIMIT)
    expect(search.replies.at(-1)?.limited).toBe(true)
  })

  it('searches only the file that changed, and says when it has no match left', async () => {
    const search = startSearch([file('a', 'tick'), file('b', 'tick')])
    await search.find(terms('tick'))
    const before = search.replies.length
    search.receive({ changed: [file('b', 'tock')], removed: [] })
    await vi.waitFor(() => expect(search.replies).toHaveLength(before + 1))
    expect(search.replies.at(-1)?.groups).toMatchObject([{ id: 'b', hits: [] }])
  })
})

describe('file filter', () => {
  it('fits names, folders and wildcards, and leaves out what starts with !', () => {
    const paths = [
      'Invoices/2026/order.xml',
      'Invoices/archive/order.xml',
      'order.xml.txt',
      'Notes/Orders.md',
    ]
    const kept = (filter: string) => paths.filter(fileFilter(filter))
    expect(kept('')).toEqual(paths)
    expect(kept('*.xml')).toEqual(paths.slice(0, 2))
    expect(kept('*.XML, !archive/')).toEqual(paths.slice(0, 1))
    expect(kept('invoices/')).toEqual(paths.slice(0, 2))
    expect(kept('invoices/**/order.*')).toEqual(paths.slice(0, 2))
    expect(kept('!*.md, !')).toEqual(paths.slice(0, 3))
  })
})

describe('workspace content search', () => {
  async function discover() {
    const { handle } = fakeFolder('Invoices', {
      '.obsidian': { 'app.json': '{"userIgnoreFilters":["archive/"]}' },
      archive: { 'ignored.xml': 'ticket' },
      'logo.png': 'ticket',
      'unreadable.txt': 'ticket',
      orders: { 'ledger.txt': 'order\r\nTicket' },
    })
    const client = new QueryClient()
    try {
      return await client.fetchQuery(
        searchFolderQuery(
          {
            id: 'root',
            name: 'Invoices',
            access: 'granted',
            handle,
          },
          true,
        ),
      )
    } finally {
      client.clear()
    }
  }

  it('checks exclusions without listing disk files when searching open tabs', async () => {
    const { handle } = fakeFolder('Notes', {
      '.obsidian': { 'app.json': '{"userIgnoreFilters":["archive/"]}' },
      archive: { 'ignored.txt': 'old' },
      'open.txt': 'on disk',
      'unopened.txt': 'not in a tab',
    })
    const root = {
      id: 'root',
      name: 'Notes',
      access: 'granted' as const,
      handle,
    }
    const list = vi.spyOn(handle, 'values')
    const client = new QueryClient()
    try {
      const tabs = await client.fetchQuery(searchFolderQuery(root, false))
      expect(list).not.toHaveBeenCalled()
      const local = {
        ...file('local.txt', 'local'),
        folderId: null,
        closed: false,
      }
      const location = { rootId: 'root', path: 'open.txt' }
      const rows = [
        { ...local, id: 'open', location, content: 'new edit' },
        local,
        { ...local, id: 'closed', closed: true },
        { ...local, id: 'image', name: 'photo.png' },
        {
          ...local,
          id: 'ignored',
          location: { rootId: 'root', path: 'archive/ignored.txt' },
        },
      ]
      const entriesIn = (
        scope: 'file' | 'tabs' | 'all',
        contents = [tabs],
        activeId = 'open',
      ) => searchEntries({ scope, activeId, rows, roots: [root], contents })
      expect(entriesIn('tabs')).toEqual([
        {
          id: 'root/open.txt',
          name: 'Notes/open.txt',
          fileId: 'open',
          location,
          content: 'new edit',
        },
        { ...file('local.txt', 'local'), fileId: 'local.txt' },
      ])
      // One file is searched whatever its vault leaves out.
      expect(entriesIn('file', [], 'ignored').map((f) => f.name)).toEqual([
        'Notes/archive/ignored.txt',
      ])
      const all = await client.fetchQuery(searchFolderQuery(root, true))
      // Open or not, a file keeps its place in its folder.
      expect(
        entriesIn('all', [all]).map((f) => [f.name, f.fileId, !!f.handle]),
      ).toEqual([
        ['local.txt', 'local.txt', false],
        ['local.txt', 'closed', false],
        ['Notes/open.txt', 'open', false],
        ['Notes/unopened.txt', undefined, true],
      ])
    } finally {
      client.clear()
    }
  })

  it('searches unopened disk files, respects exclusions and preserves matches after a read failure', async () => {
    const { files: disk } = await discover()
    expect(disk.map((f) => f.name)).toEqual([
      'Invoices/unreadable.txt',
      'Invoices/orders/ledger.txt',
    ])
    vi.spyOn(disk[0].handle!, 'getFile').mockRejectedValue(
      new Error('permission revoked'),
    )
    const search = startSearch([file('closed.xml', '<ticket/>'), ...disk])
    const groups = await search.find(terms('ticket', { wholeWord: true }))
    expect(search.replies.at(-1)?.skipped).toBe(true)
    expect(groups).toMatchObject([
      { id: 'closed.xml' },
      {
        name: 'Invoices/orders/ledger.txt',
        location: { rootId: 'root', path: 'orders/ledger.txt' },
        hits: [{ line: 2, from: 6, text: 'Ticket' }],
      },
    ])
  })

  it('drops what it read for terms that changed or a search that stopped', async () => {
    const { files: disk } = await discover()
    const search = startSearch(disk)
    search.receive({ run: 1, terms: terms('ticket') })
    search.receive({ run: 2, terms: terms('order') })
    await vi.waitFor(() =>
      expect(search.replies.at(-1)).toMatchObject({ run: 2, pending: false }),
    )
    expect(search.replies.every((reply) => reply.run === 2)).toBe(true)
    const before = search.replies.length
    search.receive({ run: 3, terms: terms('ticket') })
    search.stop()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(search.replies).toHaveLength(before)
  })
})
