import { useHotkey, useHotkeys } from '@tanstack/react-hotkeys'

import { newFile, newJsonFile } from './files'
import { openSearch } from './search-store'
import { askRename, setPalette, setTabListOpen, uiStore } from './ui-store'
import { redoActive, undoActive } from '#/components/editor/actions'
import { getFileView } from '#/components/editor/editor-store'
import { openFind, openReplace } from '#/components/editor/find'
import { toggleWordWrap } from '#/components/editor/word-wrap'
import {
  switchToNextProfile,
  switchToProfileAt,
} from '#/components/profiles/actions'
import { isMac } from '#/lib/platform'
import { profileShortcuts, shortcuts } from '#/lib/shortcuts'
import { sessionStore, setActive, setPanelOpen } from '#/lib/store/session'
import type { EditorView } from '@codemirror/view'

/** Neither hidden behind the settings or a preview, nor under a dialog. */
const isShown = (view: EditorView) =>
  view.dom.getClientRects().length > 0 &&
  !document.querySelector('[role="dialog"]')

function togglePalette() {
  setPalette(uiStore.state.palette ? null : 'commands')
}

/** Page-wide shortcuts for the editor screen. */
export function useAppShortcuts({
  activeId,
  fileIds = [],
  onOpenFromDisk,
  onTogglePanel = () => setPanelOpen(!sessionStore.state.panelOpen),
}: {
  activeId: string | null
  /** The open tabs, in order. */
  fileIds?: ReadonlyArray<string>
  onOpenFromDisk: () => void
  onTogglePanel?: () => void
}) {
  useHotkey(shortcuts.palette.hotkey, togglePalette)
  // VS Code's Quick Open; the command menu lists the open files first.
  useHotkey(shortcuts.quickOpen.hotkey, togglePalette)
  useHotkey(shortcuts.findInFiles.hotkey, () => openSearch(), {
    ignoreInputs: false,
  })
  // The editor binds these itself; from the tree or the sidebar they act on
  // the file in it. Without one on screen, the browser's own find opens.
  const inEditor =
    (command: (view: EditorView) => void) => (e: KeyboardEvent) => {
      const view = activeId ? getFileView(activeId) : undefined
      if (e.defaultPrevented || !view || !isShown(view)) return
      e.preventDefault()
      command(view)
    }
  const findOptions = { ignoreInputs: false, preventDefault: false }
  useHotkey(shortcuts.find.hotkey, inEditor(openFind), findOptions)
  useHotkey(shortcuts.replace.hotkey, inEditor(openReplace), findOptions)
  useHotkey(shortcuts.openFile.hotkey, onOpenFromDisk)
  useHotkey(shortcuts.newFile.hotkey, newFile)
  useHotkey(shortcuts.newJsonFile.hotkey, newJsonFile)
  useHotkey(shortcuts.togglePanel.hotkey, onTogglePanel)
  // VS Code's key; works in the editor too, where ⌥Z would type a character.
  useHotkey(shortcuts.wordWrap.hotkey, toggleWordWrap, { ignoreInputs: false })
  // Undo from anywhere but text fields, which keep their own history, and the
  // editor, which binds the same keys. Every change is on one timeline: an
  // edit on a tree row, a pin, a colour, a profile setting.
  const history = (action: () => void) => (e: KeyboardEvent) => {
    if (e.defaultPrevented) return
    const target = e.target
    if (
      target instanceof Element &&
      target.closest('input, textarea, select, [contenteditable]')
    )
      return
    e.preventDefault()
    action()
  }
  const historyOptions = {
    ignoreInputs: false,
    preventDefault: false,
  }
  useHotkey(shortcuts.undo.hotkey, history(undoActive), historyOptions)
  useHotkey(shortcuts.redo.hotkey, history(redoActive), historyOptions)
  useHotkey(shortcuts.redoAlt.hotkey, history(redoActive), {
    ...historyOptions,
    enabled: !isMac,
  })
  // Profiles belong to files, so these only act with a file open.
  useHotkey(shortcuts.nextProfile.hotkey, switchToNextProfile, {
    enabled: !!activeId,
  })
  useHotkeys(
    profileShortcuts.map((shortcut, index) => ({
      hotkey: shortcut.hotkey,
      callback: () => switchToProfileAt(index),
    })),
    { enabled: !!activeId },
  )
  // Step through the tabs, wrapping at either end. Text fields and the
  // editor keep the keys when they use them, as for word jumps on Windows.
  const stepTab = (step: number) => (e: KeyboardEvent) => {
    if (e.defaultPrevented || fileIds.length < 2) return
    const target = e.target
    if (target instanceof Element && target.closest('input, textarea, select'))
      return
    e.preventDefault()
    const index = activeId ? fileIds.indexOf(activeId) : -1
    setActive(fileIds.at((index + step) % fileIds.length) ?? null)
  }
  const tabOptions = { ignoreInputs: false, preventDefault: false }
  useHotkey(shortcuts.previousTab.hotkey, stepTab(-1), tabOptions)
  useHotkey(shortcuts.nextTab.hotkey, stepTab(1), tabOptions)
  useHotkey(
    shortcuts.tabList.hotkey,
    () => setTabListOpen(!uiStore.state.tabListOpen),
    { enabled: fileIds.length > 0 },
  )
  // Works in the editor too, but not in text fields such as the rename
  // dialog, and not on a tree row, where F2 edits the value.
  useHotkey(
    shortcuts.rename.hotkey,
    (e) => {
      if (e.defaultPrevented || !activeId) return
      const target = e.target as HTMLElement
      if (target.closest('input, textarea, select')) return
      e.preventDefault()
      askRename(activeId)
    },
    { ignoreInputs: false, preventDefault: false },
  )
}
