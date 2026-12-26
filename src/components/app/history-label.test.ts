import { EditorState } from '@codemirror/state'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { stepLabel } from './history-label'
import { createFile, renameFile } from '#/lib/store/files'
import {
  findHighlight,
  setHighlight,
  toggleHighlight,
} from '#/lib/store/highlights'
import {
  flushHistory,
  historySteps,
  recordTextEdit,
  resetHistory,
  withoutHistory,
} from '#/lib/store/history'
import { pinTag, unpinTag } from '#/lib/store/pins'
import { deleteProfile } from '#/lib/store/profile-actions'
import { createProfile } from '#/lib/store/profiles'
import { workspaceReady } from '#/lib/store/workspace'

beforeAll(() => workspaceReady())
beforeEach(() => resetHistory())

function latest() {
  flushHistory()
  const step = historySteps().steps.at(-1)
  if (!step) throw new Error('Nothing was recorded')
  return stepLabel(step)
}

/** Replaces `from` to `to` in `doc` as `event` would. */
function edit(
  event: string,
  doc: string,
  from: number,
  to: number,
  insert = '',
) {
  const file = withoutHistory(() => createFile('order.xml', doc))
  const before = EditorState.create({ doc })
  const tr = before.update({ changes: { from, to, insert } })
  recordTextEdit({
    fileId: file.id,
    event,
    changes: tr.changes,
    before: before.doc,
    after: tr.newDoc,
    selectionBefore: before.selection,
    selection: tr.newSelection,
  })
  return latest()
}

describe('stepLabel', () => {
  it('names an edit by how it was made, with its text and file', () => {
    expect(edit('input.type', '', 0, 0, 'hello\n  world')).toMatchObject({
      kind: 'typed',
      title: 'Typed',
      detail: 'hello world',
      place: 'order.xml',
    })
    expect(edit('delete.backward', 'hello', 1, 3)).toMatchObject({
      title: 'Deleted',
      detail: 'el',
    })
    expect(edit('input.paste', '', 0, 0, '<a/>').title).toBe('Pasted')
    expect(edit('delete.cut', 'hello', 0, 5).title).toBe('Cut')
    expect(edit('input.format', '<a/>', 0, 4, '<a />')).toMatchObject({
      title: 'Formatted',
      detail: undefined,
    })
    expect(edit('input.tree', '<a>1</a>', 3, 4, '2')).toMatchObject({
      title: 'Edited in the tree',
      detail: '2',
    })
    expect(edit('input', 'ab', 1, 1, '\n')).toMatchObject({
      title: 'New line',
      detail: undefined,
    })
  })

  it('names a change to a setting by what it was about', () => {
    pinTag('Body')
    expect(latest()).toMatchObject({ title: 'Pinned', detail: 'Body' })
    unpinTag('Body')
    expect(latest()).toMatchObject({ title: 'Unpinned', detail: 'Body' })
    setHighlight('Header', 'red')
    expect(latest().title).toBe('Highlighted')
    setHighlight('Header', 'blue')
    expect(latest().title).toBe('Changed highlight colour')
    toggleHighlight(findHighlight('Header')!.id)
    expect(latest().title).toBe('Hid highlight')
  })

  it('shows both names of a renamed file', () => {
    const file = withoutHistory(() => createFile('a.xml', '<a/>'))
    renameFile(file.id, 'b.xml')
    expect(latest()).toMatchObject({
      title: 'Renamed file',
      detail: 'a.xml → b.xml',
    })
  })

  it('names what a deleted profile took with it after the profile', async () => {
    const profile = await createProfile({ name: 'Orders' })
    withoutHistory(() => createFile('c.xml', '<c/>', profile.id))
    flushHistory()
    await deleteProfile(profile.id)
    expect(latest()).toMatchObject({
      title: 'Deleted profile',
      detail: 'Orders',
    })
  })
})
