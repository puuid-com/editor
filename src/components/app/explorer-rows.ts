import { matchesKeyboardEvent } from '@tanstack/react-hotkeys'
import { desktop } from '#/lib/desktop'
import { shortcuts } from '#/lib/shortcuts'

// Row styles and behaviour every workspace of the explorer shares.

/** On desktop, the focused row gets F2 before the active tab does. */
export function renameOnF2(rename: () => void) {
  if (!desktop()) return
  return {
    'aria-keyshortcuts': shortcuts.rename.hotkey,
    // WebKit doesn't focus clicked buttons. Otherwise F2 after a click on
    // a folder would rename the open tab instead.
    onClickCapture: (event: React.MouseEvent<HTMLButtonElement>) => {
      event.currentTarget.focus({ preventScroll: true })
    },
    onKeyDown: (event: React.KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        !matchesKeyboardEvent(event.nativeEvent, shortcuts.rename.hotkey)
      )
        return
      event.preventDefault()
      if (!event.repeat) rename()
    },
  }
}

/** A tree row owns its hover and selected colors; the buttons inside stay flat. */
export const rowClass =
  'group/row flex min-w-0 items-center rounded-md text-foreground/85 hover:bg-sidebar-accent hover:text-foreground has-[[aria-haspopup=menu][aria-expanded=true]]:bg-sidebar-accent has-[[aria-haspopup=menu][aria-expanded=true]]:text-foreground'
export const rowButtonClass =
  'h-8 min-w-0 flex-1 justify-start px-2 text-[13px] font-normal hover:bg-transparent hover:text-inherit aria-expanded:bg-transparent aria-expanded:text-inherit md:h-7 dark:hover:bg-transparent'
/** The selected row: the file in the editor, in the interface's colour. */
export const activeRowClass =
  'bg-brand/10 text-foreground hover:bg-brand/14 dark:bg-brand/16 dark:hover:bg-brand/20'
/** What a folder or workspace holds, set in from its row along a guide line. */
export const nestClass = 'ml-3.5 border-l border-sidebar-border pl-1.5'

/** Set on the selected row, so the explorer scrolls to it as it opens. */
export function scrollToRow(node: HTMLElement | null) {
  node?.scrollIntoView({ block: 'nearest' })
}
