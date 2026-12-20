import { setSettingsActive } from './settings-tab'
import { openCompare } from './ui-store'
import { setActive } from '#/lib/store/session'

/** The ends of a sheet's header a clasp takes the place of. */
export interface HeaderSeams {
  left: boolean
  right: boolean
  /** Either pane of the seam is narrow: the clasp shows its icons only. */
  compact: boolean
}

/** A file's own surface on the app's frame; phones have room for one, edge to edge. */
export const sheetClass =
  'flex h-full min-w-0 flex-col overflow-hidden bg-background md:rounded-xl md:border'

/** A pane at least this wide has room for the clasp's labels. */
export const CLASP_WIDTH = 460

/** The capsule that joins two files, at rest and while they're compared. */
export const claspClass =
  'flex h-7 shrink-0 items-center rounded-full border bg-background p-0.5 text-[11px] max-md:h-11 [&_button]:h-5.5 [&_button]:min-w-5.5 [&_button]:rounded-full max-md:[&_button]:h-10'

/** Compares two open files, `a` as the original. */
export function compareFiles(a: string, b: string) {
  setSettingsActive(false)
  setActive(b)
  openCompare(b, a)
}
