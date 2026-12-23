import {
  gotoLine,
  selectNextOccurrence,
  selectSelectionMatches,
} from '@codemirror/search'
import {
  IconCursorText,
  IconListNumbers,
  IconReplace,
  IconSearch,
  IconSelectAll,
} from '@tabler/icons-react'

import { openFind, openReplace } from '#/components/editor/find'
import { shortcuts } from '#/lib/shortcuts'
import { m } from '#/paraglide/messages'

/** The palette and shortcut guide share CodeMirror's search commands. */
export const searchCommands = [
  {
    label: m.edit_find,
    shortcut: shortcuts.find,
    icon: IconSearch,
    command: openFind,
  },
  {
    label: m.edit_replace,
    shortcut: shortcuts.replace,
    icon: IconReplace,
    command: openReplace,
  },
  {
    label: m.edit_line,
    shortcut: shortcuts.goToLine,
    icon: IconListNumbers,
    command: gotoLine,
  },
  {
    label: m.edit_select_next,
    shortcut: shortcuts.selectNext,
    icon: IconCursorText,
    command: selectNextOccurrence,
  },
  {
    label: m.edit_select_all,
    shortcut: shortcuts.selectAllMatches,
    icon: IconSelectAll,
    command: selectSelectionMatches,
    needsSelection: true,
  },
]
