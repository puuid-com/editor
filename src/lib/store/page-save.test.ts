import {
  createCollection,
  createIndexedDB,
  indexedDBCollectionOptions,
} from '@tanstack/react-db'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'

import {
  createFile,
  fileSchema,
  filesCollection,
  renameFile,
  saveContent,
  settleContentSave,
  startPageSave,
} from './files'
import { settleWrites } from './persist'
import { workspaceReady } from './workspace'

beforeAll(() => workspaceReady())

let stop: () => void
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  stop = startPageSave()
})

afterEach(async () => {
  stop()
  await settleContentSave()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('commits the latest rows before pagehide returns, without waiting for the timer', async () => {
  const a = createFile('a.xml', '<old/>')
  const b = createFile('b.xml', '<old/>')
  const untouched = createFile('untouched.xml')
  await settleWrites()
  expect(await filesCollection.utils.exportData()).toContainEqual(untouched)
  const commit = vi.spyOn(IDBTransaction.prototype, 'commit')
  const put = vi.spyOn(IDBObjectStore.prototype, 'put')
  saveContent({ id: a.id, content: '<typing/>' })
  saveContent({ id: b.id, content: '<second/>' })
  saveContent({ id: a.id, content: '<latest/>' })
  renameFile(a.id, 'renamed.xml')
  expect(put).not.toHaveBeenCalled()
  window.dispatchEvent(new Event('pagehide'))
  expect(commit).toHaveBeenCalledOnce()
  expect(put).not.toHaveBeenCalledWith(expect.anything(), untouched.id)
  const stored = await filesCollection.utils.exportData()
  expect(stored.find((row) => row.id === a.id)).toMatchObject({
    name: 'renamed.xml',
    content: '<latest/>',
  })
  expect(stored.find((row) => row.id === b.id)?.content).toBe('<second/>')
})

it('protects the very first keystroke while the new file is still being inserted', async () => {
  const commit = vi.spyOn(IDBTransaction.prototype, 'commit')
  const file = createFile('new.txt', 'x')
  window.dispatchEvent(new Event('pagehide'))
  expect(commit).toHaveBeenCalledOnce()
  expect(await filesCollection.utils.exportData()).toContainEqual(file)
  await settleWrites()
})

it('saves the latest edit when a previous write is still in flight', async () => {
  const { id } = createFile('busy.txt', 'original')
  await settleWrites()
  saveContent({ id, content: 'earlier' })
  vi.advanceTimersByTime(400)
  // A second edit now belongs to a fresh transaction, with its own timer.
  saveContent({ id, content: 'latest' })
  window.dispatchEvent(new Event('pagehide'))
  const stored = await filesCollection.utils.exportData()
  expect(stored.find((row) => row.id === id)?.content).toBe('latest')
})

it('batches normal typing, flushes on hide and leaves settled files alone', async () => {
  const { id } = createFile('visibility.txt')
  await settleWrites()
  const write = vi.spyOn(filesCollection.utils, 'acceptMutations')
  const commit = vi.spyOn(IDBTransaction.prototype, 'commit')
  saveContent({ id, content: 'a' })
  vi.advanceTimersByTime(300)
  saveContent({ id, content: 'ab' })
  vi.advanceTimersByTime(399)
  expect(write).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1)
  await settleContentSave()
  expect(write).toHaveBeenCalledOnce()

  saveContent({ id, content: 'abc' })
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  document.dispatchEvent(new Event('visibilitychange'))
  expect(write).toHaveBeenCalledOnce()
  hidden.mockReturnValue(true)
  document.dispatchEvent(new Event('visibilitychange'))
  await settleContentSave()
  expect(write).toHaveBeenCalledTimes(2)
  window.dispatchEvent(new Event('pagehide'))
  expect(commit).not.toHaveBeenCalled()
})

it('updates an already open tab even if the departing page never runs another timer', async () => {
  const { id } = createFile('shared.txt', 'old')
  await settleWrites()
  const db = await createIndexedDB({
    name: 'xml-editor',
    version: 2,
    stores: ['files'],
  })
  const other = createCollection(
    indexedDBCollectionOptions({
      db,
      name: 'files',
      id: 'other-tab-files',
      schema: fileSchema,
      getKey: (file) => file.id,
    }),
  )
  try {
    await other.preload()
    expect(other.get(id)?.content).toBe('old')
    const changed = new Promise<void>((resolve) => {
      other.subscribeChanges(() => resolve(), { includeInitialState: false })
    })
    saveContent({ id, content: 'just typed' })
    window.dispatchEvent(new Event('pagehide'))
    await changed
    expect(other.get(id)?.content).toBe('just typed')
  } finally {
    await other.cleanup()
    db.close()
  }
})
