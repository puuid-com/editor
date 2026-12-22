import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { convertActive } from './convert'
import { dismissNotice, noticeStore } from './notice-store'
import {
  parseActive,
  publishParse,
  setView,
} from '#/components/editor/editor-store'
import { docLanguage } from '#/components/editor/language'
import { createFile, filesCollection } from '#/lib/store/files'
import { foldersCollection, moveFile, saveFolder } from '#/lib/store/folders'
import { settleWrites } from '#/lib/store/persist'
import { sessionStore } from '#/lib/store/session'
import { workspaceReady } from '#/lib/store/workspace'
import type { DocLanguage } from '#/lib/document'

beforeAll(() => workspaceReady())

const views: Array<EditorView> = []

afterEach(async () => {
  views.splice(0).forEach((view) => view.destroy())
  setView(null)
  dismissNotice()
  const ids = [...filesCollection.keys()]
  if (ids.length) await filesCollection.delete(ids).isPersisted.promise
  await settleWrites()
})

function open(name: string, text: string, language: DocLanguage) {
  const file = createFile(name, 'saved before the last edit')
  const view = new EditorView({
    state: EditorState.create({
      doc: text,
      extensions: docLanguage.of(language),
    }),
  })
  views.push(view)
  setView(view)
  publishParse(file.id, parseActive())
  return file
}

const active = () => filesCollection.get(sessionStore.state.activeId ?? '')

describe('convertActive', () => {
  it('opens the edited text as a new file and leaves the source alone', () => {
    const file = open('orders.csv', 'id\n1\n', 'csv')
    convertActive('sql')
    expect(active()).toMatchObject({
      name: 'orders.sql',
      content: 'INSERT INTO orders (id) VALUES\n(1);\n',
      profileId: file.profileId,
    })
    expect(filesCollection.get(file.id)?.name).toBe('orders.csv')
    expect(noticeStore.state?.message).toBe('Rows converted: 1')
    convertActive('sql')
    expect(active()?.name).toBe('orders-2.sql')
  })

  it('says which part of the file became the rows', () => {
    open('data.json', '{"n": 1, "orders": [{"id": 1}, {"id": 2}]}', 'json')
    convertActive('csv')
    expect(noticeStore.state?.message).toBe('Rows converted from orders: 2')
  })

  it('puts the new file in the folder of the source', async () => {
    const file = open('a.csv', 'id\n1\n', 'csv')
    await saveFolder('exports', null)
    const [folder] = [...foldersCollection.values()]
    await moveFile(file.id, folder.id)
    convertActive('json')
    await expect.poll(() => active()?.folderId).toBe(folder.id)
  })

  it('opens nothing for a file with errors or no data', () => {
    open('a.json', '{"a": }', 'json')
    convertActive('csv')
    expect(noticeStore.state).toMatchObject({
      tone: 'error',
      message: 'Fix the errors before converting',
      action: { label: 'Go to' },
    })
    dismissNotice()
    open('b.json', '[]', 'json')
    convertActive('csv')
    expect(noticeStore.state?.message).toBe('There is nothing to convert yet.')
    expect(filesCollection.size).toBe(2)
  })
})
