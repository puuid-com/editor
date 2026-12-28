import { fireEvent, render } from '@testing-library/react'
import { useSelector } from '@tanstack/react-store'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { closeTabs, newFile, newJsonFile } from './files'
import { closeSettings, openSettings, settingsTab } from './settings-tab'
import { askRename, setPalette, setTabListOpen, uiStore } from './ui-store'
import { searchStore } from './search-store'
import { useAppShortcuts } from './use-app-shortcuts'
import { redoActive, undoActive } from '#/components/editor/actions'
import { sessionStore, setActive, setPanelOpen } from '#/lib/store/session'

vi.mock('./files', () => ({
  newFile: vi.fn(() => 'new'),
  newJsonFile: vi.fn(),
  closeTabs: vi.fn(async () => {}),
}))
vi.mock('#/components/editor/actions', () => ({
  undoActive: vi.fn(),
  redoActive: vi.fn(),
}))

const onOpenFromDisk = vi.fn()

function Harness({ children }: { children?: React.ReactNode }) {
  const activeId = useSelector(sessionStore, (s) => s.activeId) ?? 'a'
  const settingsShown = useSelector(settingsTab, (s) => s.active)
  useAppShortcuts({
    activeId,
    settingsShown,
    fileIds: ['a', 'b', 'c'],
    onOpenFromDisk,
  })
  return <>{children}</>
}

afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllGlobals()
  closeSettings()
  askRename(null)
  setPalette(null)
  setTabListOpen(false)
  setPanelOpen(true)
  setActive(null)
})

describe('useAppShortcuts', () => {
  const create = { key: 'n', code: 'KeyN', ctrlKey: true }
  const close = { key: 'w', code: 'KeyW', ctrlKey: true }
  const commands = { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true }

  it('leaves desktop keys to the browser on the website', () => {
    render(<Harness />)
    for (const keys of [create, close, commands])
      expect(fireEvent.keyDown(document, keys)).toBe(true)
    expect(newFile).not.toHaveBeenCalled()
    expect(closeTabs).not.toHaveBeenCalled()
    expect(uiStore.state.palette).toBeNull()
  })

  it('creates and closes just one tab from the editor and opens commands in the app', () => {
    vi.stubGlobal('editorDesktop', {})
    const { getByTestId } = render(
      <Harness>
        <div data-testid="editor" contentEditable />
      </Harness>,
    )
    const editor = getByTestId('editor')
    for (const keys of [create, close, commands]) {
      expect(fireEvent.keyDown(editor, keys)).toBe(false)
      fireEvent.keyDown(editor, { ...keys, repeat: true })
    }
    expect(newFile).toHaveBeenCalledOnce()
    expect(closeTabs).toHaveBeenCalledExactlyOnceWith(['a'], expect.any(Array))
    expect(uiStore.state.palette).toBe('commands')
    fireEvent.keyDown(editor, commands)
    expect(uiStore.state.palette).toBeNull()
  })

  it('closes settings without closing or renaming the file behind them', () => {
    vi.stubGlobal('editorDesktop', {})
    openSettings()
    render(<Harness />)
    fireEvent.keyDown(document, { key: 'F2', code: 'F2' })
    expect(uiStore.state.renameId).toBeNull()
    fireEvent.keyDown(document, close)
    expect(settingsTab.state.open).toBe(false)
    expect(closeTabs).not.toHaveBeenCalled()
  })

  it.each(['dialog', 'alertdialog'])(
    'leaves files alone under a %s',
    (role) => {
      vi.stubGlobal('editorDesktop', {})
      const { getByRole } = render(
        <Harness>
          <div role={role}>
            <button type="button">Cancel</button>
          </div>
        </Harness>,
      )
      for (const keys of [create, close, commands, { key: 'F2', code: 'F2' }])
        fireEvent.keyDown(getByRole('button'), keys)
      expect(newFile).not.toHaveBeenCalled()
      expect(closeTabs).not.toHaveBeenCalled()
      expect(uiStore.state.palette).toBeNull()
      expect(uiStore.state.renameId).toBeNull()
    },
  )

  it('renames the active file with F2, even from the editor', () => {
    const { getByTestId } = render(
      <Harness>
        <div data-testid="editor" contentEditable tabIndex={0} />
      </Harness>,
    )
    fireEvent.keyDown(getByTestId('editor'), { key: 'F2', code: 'F2' })
    expect(uiStore.state.renameId).toBe('a')
  })

  it('leaves F2 alone in text fields and on rows that handle it', () => {
    const { getByRole, getByTestId } = render(
      <Harness>
        <input />
        <div
          data-testid="row"
          tabIndex={0}
          onKeyDown={(e) => e.preventDefault()}
        />
      </Harness>,
    )
    fireEvent.keyDown(getByRole('textbox'), { key: 'F2', code: 'F2' })
    fireEvent.keyDown(getByTestId('row'), { key: 'F2', code: 'F2' })
    expect(uiStore.state.renameId).toBeNull()
  })

  it('creates a file with Mod+Alt+N, whatever character Alt types', () => {
    render(<Harness />)
    fireEvent.keyDown(document, {
      key: '˜',
      code: 'KeyN',
      ctrlKey: true,
      altKey: true,
    })
    expect(newFile).toHaveBeenCalledOnce()
  })

  it('creates a JSON file with Mod+Alt+Shift+N', () => {
    render(<Harness />)
    fireEvent.keyDown(document, {
      key: 'Ñ',
      code: 'KeyN',
      ctrlKey: true,
      altKey: true,
      shiftKey: true,
    })
    expect(newJsonFile).toHaveBeenCalledOnce()
    expect(newFile).not.toHaveBeenCalled()
  })

  it('toggles the command menu, side panel and file picker', () => {
    render(<Harness />)
    fireEvent.keyDown(document, { key: 'p', code: 'KeyP', ctrlKey: true })
    expect(uiStore.state.palette).toBe('commands')
    fireEvent.keyDown(document, { key: 'b', code: 'KeyB', ctrlKey: true })
    expect(sessionStore.state.panelOpen).toBe(false)
    fireEvent.keyDown(document, { key: 'o', code: 'KeyO', ctrlKey: true })
    expect(onOpenFromDisk).toHaveBeenCalledOnce()
  })
  it('opens content search from the editor with Mod+Shift+F', () => {
    const { getByTestId } = render(
      <Harness>
        <div contentEditable data-testid="editor" />
      </Harness>,
    )
    fireEvent.keyDown(getByTestId('editor'), {
      key: 'F',
      code: 'KeyF',
      ctrlKey: true,
      shiftKey: true,
    })
    expect(searchStore.state).toMatchObject({ shown: true, asked: 1 })
    expect(uiStore.state.palette).toBeNull()
  })

  it('toggles the list of tabs with Mod+Shift+A', () => {
    render(<Harness />)
    const press = () =>
      fireEvent.keyDown(document, {
        key: 'A',
        code: 'KeyA',
        ctrlKey: true,
        shiftKey: true,
      })
    press()
    expect(uiStore.state.tabListOpen).toBe(true)
    press()
    expect(uiStore.state.tabListOpen).toBe(false)
  })

  it('steps through the tabs with Control and the arrow keys', () => {
    render(<Harness />)
    const press = (key: string) =>
      fireEvent.keyDown(document, { key, code: key, ctrlKey: true })
    press('ArrowRight')
    expect(sessionStore.state.activeId).toBe('b')
    press('ArrowLeft')
    press('ArrowLeft')
    expect(sessionStore.state.activeId).toBe('c')
    press('ArrowRight')
    expect(sessionStore.state.activeId).toBe('a')
  })

  it('leaves Control and the arrow keys to text fields', () => {
    const { getByRole } = render(
      <Harness>
        <input />
      </Harness>,
    )
    fireEvent.keyDown(getByRole('textbox'), {
      key: 'ArrowRight',
      code: 'ArrowRight',
      ctrlKey: true,
    })
    expect(sessionStore.state.activeId).toBeNull()
  })

  it('undoes and redoes the active file from outside the editor', () => {
    const { getByTestId } = render(
      <Harness>
        <div data-testid="row" tabIndex={0} />
      </Harness>,
    )
    const row = getByTestId('row')
    fireEvent.keyDown(row, { key: 'z', code: 'KeyZ', ctrlKey: true })
    expect(undoActive).toHaveBeenCalledOnce()
    fireEvent.keyDown(row, {
      key: 'Z',
      code: 'KeyZ',
      ctrlKey: true,
      shiftKey: true,
    })
    expect(redoActive).toHaveBeenCalledOnce()
  })

  it('leaves undo to text fields and the editor', () => {
    const { getByRole, getByTestId } = render(
      <Harness>
        <input />
        <div data-testid="editor" contentEditable tabIndex={0} />
      </Harness>,
    )
    const press = (target: Element) =>
      fireEvent.keyDown(target, { key: 'z', code: 'KeyZ', ctrlKey: true })
    press(getByRole('textbox'))
    press(getByTestId('editor'))
    expect(undoActive).not.toHaveBeenCalled()
  })
})
