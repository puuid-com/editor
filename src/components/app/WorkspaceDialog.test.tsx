import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { closeFolder, startDiskSync } from './disk-workspace'
import { pickFromDisk } from './files'
import { WorkspaceDialog } from './WorkspaceDialog'
import { saveActive } from '#/components/editor/disk'
import { editorStore } from '#/components/editor/editor-store'
import type { Desktop } from '#/lib/desktop'
import { diskStore, rootsStore } from '#/lib/store/disk'
import {
  createFile,
  fileAt,
  filesCollection,
  saveContent,
} from '#/lib/store/files'
import { workspaceReady } from '#/lib/store/workspace'
import { fakeFolder } from '#/test/fake-fs'

beforeAll(() => workspaceReady())

let folder: ReturnType<typeof fakeFolder>
let app: Desktop
beforeEach(() => {
  // Fake handles can't be cloned into IndexedDB; folders still work in memory.
  vi.spyOn(console, 'error').mockImplementation(() => {})
  folder = fakeFolder('Editor', { notes: { 'a.txt': 'on disk' } })
  app = {
    defaultWorkspace: () => Promise.resolve('/Users/me/Editor'),
    createDefaultWorkspace: () => Promise.resolve(folder.handle),
    reviveHandle: (stored) => stored,
    beforeQuit: null,
  }
  vi.stubGlobal('editorDesktop', app)
})
afterEach(() => {
  rootsStore.setState(() => [])
  editorStore.setState((state) => ({ ...state, fileId: null }))
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function openWorkspace() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <WorkspaceDialog desktop={app} />
    </QueryClientProvider>,
  )
  expect(await screen.findByText('/Users/me/Editor')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Use this folder' }))
  await waitFor(() =>
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
  )
  return rootsStore.state[0]
}

describe('the workspace of the desktop app', () => {
  it('has to be chosen, again once the last folder closes', async () => {
    const root = await openWorkspace()
    expect(root.name).toBe('Editor')
    await closeFolder(root).catch(() => undefined)
    const dialog = await screen.findByRole('alertdialog')
    fireEvent.keyDown(dialog, { key: 'Escape' })
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })

  it('takes files saved into it', async () => {
    const root = await openWorkspace()
    const file = createFile('new.txt', 'typed')
    editorStore.setState((state) => ({ ...state, fileId: file.id }))
    const pick = vi.fn((_: SaveFilePickerOptions) =>
      folder.handle.getFileHandle('new.txt', { create: true }),
    )
    vi.stubGlobal('showSaveFilePicker', pick)
    saveActive()
    await waitFor(() => expect(folder.read('new.txt')).toBe('typed'))
    expect(pick.mock.calls[0][0].startIn).toBe(root.handle)
    await waitFor(() =>
      expect(filesCollection.get(file.id)?.location).toEqual({
        rootId: root.id,
        path: 'new.txt',
      }),
    )
  })

  it('opens its own files as part of it', async () => {
    const root = await openWorkspace()
    const notes = await folder.handle.getDirectoryHandle('notes')
    const handle = await notes.getFileHandle('a.txt')
    vi.stubGlobal('showOpenFilePicker', () => Promise.resolve([handle]))
    await pickFromDisk()
    await pickFromDisk()
    const open = [...filesCollection.values()].filter(
      (file) => file.name === 'a.txt',
    )
    expect(open).toHaveLength(1)
    expect(fileAt(root.id, 'notes/a.txt')?.id).toBe(open[0].id)
  })

  it('gets edits still waiting to save before the app closes', async () => {
    const root = await openWorkspace()
    const stop = startDiskSync()
    const notes = await folder.handle.getDirectoryHandle('notes')
    const handle = await notes.getFileHandle('a.txt')
    vi.stubGlobal('showOpenFilePicker', () => Promise.resolve([handle]))
    await pickFromDisk()
    const { id } = fileAt(root.id, 'notes/a.txt')!
    expect(diskStore.state[id]?.saved).toBe('on disk')
    saveContent({ id, content: 'typed last' })
    await app.beforeQuit?.()
    expect(folder.read('notes/a.txt')).toBe('typed last')
    stop()
  })
})
