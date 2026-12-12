import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { DefaultsConfirmDialog } from './ChangesDialogs'
import { dismissNotice } from './notice-store'
import { setDefaultsPreview } from './ui-store'
import { applyDefaultsActive } from '#/components/editor/actions'
import {
  parseActive,
  publishParse,
  setView,
} from '#/components/editor/editor-store'
import { docLanguage } from '#/components/editor/language'
import {
  defaultsCollection,
  enabledDefaults,
  setDefault,
} from '#/lib/store/defaults'
import { createFile, filesCollection } from '#/lib/store/files'
import { settleWrites } from '#/lib/store/persist'
import { workspaceReady } from '#/lib/store/workspace'

const TEXT = '<r><id>1</id><status>new</status></r>'
let view: EditorView

beforeAll(() => workspaceReady())

beforeEach(() => {
  const file = createFile('file.xml', TEXT)
  view = new EditorView({
    state: EditorState.create({ doc: TEXT, extensions: docLanguage.of('xml') }),
  })
  setView(view)
  publishParse(file.id, parseActive())
  setDefault('id', '0')
  setDefault('status', 'done')
  applyDefaultsActive()
})

afterEach(async () => {
  setDefaultsPreview(null)
  setView(null)
  view.destroy()
  dismissNotice()
  for (const collection of [defaultsCollection, filesCollection]) {
    const ids = [...collection.keys()]
    if (ids.length) await collection.delete(ids).isPersisted.promise
  }
  await settleWrites()
})

const toggle = (key: string) =>
  screen.getByRole('switch', { name: `Use the default for ${key}` })

describe('defaults confirmation', () => {
  it('leaves out the defaults turned off, and keeps their rules on', () => {
    render(<DefaultsConfirmDialog />)
    fireEvent.click(toggle('id'))
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))

    expect(view.state.doc.toString()).toBe(
      '<r><id>1</id><status>done</status></r>',
    )
    expect(enabledDefaults().map((r) => r.key)).toEqual(['id', 'status'])
  })

  it('has nothing to apply once every default is turned off', () => {
    render(<DefaultsConfirmDialog />)
    fireEvent.click(toggle('id'))
    fireEvent.click(toggle('status'))
    expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled()
  })

  it('starts with every default on again the next time', async () => {
    render(<DefaultsConfirmDialog />)
    fireEvent.click(toggle('id'))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(view.state.doc.toString()).toBe(TEXT)

    applyDefaultsActive()
    expect(
      await screen.findByRole('switch', { name: 'Use the default for id' }),
    ).toBeChecked()
  })
})
