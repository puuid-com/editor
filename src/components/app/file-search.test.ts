import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'

import { FILE_LIMIT, TOTAL_LIMIT, searchWorkspace } from './file-search'
import { searchFolderQuery, searchSources } from './search-folders'
import { fakeFolder } from '#/test/fake-fs'
import type { SearchFile, SearchReply, SearchResults } from './file-search'

const file = (id: string, content: string) => ({ id, name: id, content })

async function findInFiles(
  files: Array<SearchFile>,
  query: string,
  matchCase: boolean,
  wholeWord = false,
) {
  let results: SearchResults = { groups: [], count: 0, limited: false }
  await searchWorkspace(
    { files, disk: [] },
    { query, matchCase, wholeWord },
    (reply) => {
      results = reply.results
    },
    () => false,
  )
  return results
}

describe('file content matches', () => {
  it('groups literal matches and uses editor offsets for CRLF and CR files', async () => {
    const results = await findInFiles(
      [file('a.xml', 'İ\r\n<X.Y/>\r<x.y/>'), file('b.json', '{"x.y":1}')],
      'x.y',
      false,
    )
    expect(
      results.groups.map((g) => g.hits.map((h) => [h.from, h.line, h.text])),
    ).toEqual([
      [
        [3, 2, 'X.Y'],
        [10, 3, 'x.y'],
      ],
      [[2, 1, 'x.y']],
    ])
    expect(results.groups[0].hits[0]).toMatchObject({
      before: '<',
      after: '/>',
    })
  })

  it('honours case, whitespace and regexp punctuation', async () => {
    const files = [file('a', 'a [a.*] [A.*]')]
    expect(
      (await findInFiles(files, ' [A.*]', true)).groups[0].hits,
    ).toHaveLength(1)
    expect((await findInFiles(files, '', false)).groups).toEqual([])
    expect((await findInFiles(files, 'absent', false)).groups).toEqual([])
  })

  it('matches whole words across scripts and keeps the original case and offsets', async () => {
    const files = [
      file('a', 'id² éid id_2 userId id界 id\u0301\r\n<ID>id</ID>'),
    ]
    const result = await findInFiles(files, 'id', false, true)
    expect(result.count).toBe(3)
    expect(result.groups[0].hits.map((hit) => hit.text)).toEqual([
      'ID',
      'id',
      'ID',
    ])
    expect(result.groups[0].hits[0]).toMatchObject({
      line: 2,
      from: files[0].content.indexOf('ID') - 1,
    })
    expect((await findInFiles(files, 'id', true, true)).count).toBe(1)
  })

  it('treats punctuation in whole words as literal text', async () => {
    const files = [file('a', 'a.b a-b xa.b a.bc (A.B)')]
    expect((await findInFiles(files, 'a.b', false, true)).count).toBe(2)
  })

  it('caps common matches and still includes later files', async () => {
    const files = Array.from({ length: 8 }, (_, i) =>
      file(String(i), 'x'.repeat(FILE_LIMIT + 1)),
    )
    const results = await findInFiles(files, 'x', true)
    expect(results.groups[0].hits).toHaveLength(FILE_LIMIT)
    expect(results.groups.flatMap((g) => g.hits)).toHaveLength(TOTAL_LIMIT)
    expect(results.limited).toBe(true)
    expect(
      (await findInFiles([file('a', 'x'.repeat(FILE_LIMIT))], 'x', true))
        .limited,
    ).toBe(false)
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
          'all',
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
      const tabs = await client.fetchQuery(searchFolderQuery(root, 'tabs'))
      expect(list).not.toHaveBeenCalled()
      const local = {
        ...file('local.txt', 'local'),
        folderId: null,
        closed: false,
      }
      const rows = [
        local,
        { ...local, id: 'closed', closed: true },
        { ...local, id: 'image', name: 'photo.png' },
        {
          ...local,
          id: 'open',
          location: { rootId: 'root', path: 'open.txt' },
          content: 'new edit',
        },
        {
          ...local,
          id: 'ignored',
          location: { rootId: 'root', path: 'archive/ignored.txt' },
        },
      ]
      expect(searchSources('tabs', rows, [root], [tabs])).toEqual({
        files: [
          file('local.txt', 'local'),
          { id: 'open', name: 'Notes/open.txt', content: 'new edit' },
        ],
        disk: [],
      })
      const all = await client.fetchQuery(searchFolderQuery(root, 'all'))
      const sources = searchSources('all', rows, [root], [all])
      expect(sources.files.map((f) => f.id)).toEqual([
        'local.txt',
        'closed',
        'open',
      ])
      expect(sources.disk.map((f) => f.name)).toEqual(['Notes/unopened.txt'])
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
    vi.spyOn(disk[0].handle, 'getFile').mockRejectedValue(
      new Error('permission revoked'),
    )
    const replies: Array<SearchReply> = []
    await searchWorkspace(
      { files: [file('closed.xml', '<ticket/>')], disk },
      { query: 'ticket', matchCase: false, wholeWord: true },
      (reply) => replies.push(structuredClone(reply)),
      () => false,
    )
    expect(replies[0]).toMatchObject({
      pending: true,
      results: { groups: [{ id: 'closed.xml' }] },
    })
    expect(replies.at(-1)).toMatchObject({
      pending: false,
      skipped: true,
      results: {
        groups: [
          { id: 'closed.xml' },
          {
            name: 'Invoices/orders/ledger.txt',
            hits: [
              {
                line: 2,
                from: 6,
                text: 'Ticket',
                location: { rootId: 'root', path: 'orders/ledger.txt' },
              },
            ],
          },
        ],
      },
    })
  })

  it('drops obsolete disk results at the next batch', async () => {
    const { files: disk } = await discover()
    const send = vi.fn()
    await searchWorkspace(
      { files: [], disk },
      { query: 'ticket', matchCase: false, wholeWord: true },
      send,
      () => true,
    )
    expect(send).toHaveBeenCalledTimes(1)
    expect(send.mock.calls[0][0].pending).toBe(true)
  })
})
