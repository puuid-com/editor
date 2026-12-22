import { persistedStore } from './persist'
import { singleton } from './singleton'
import type { FilePaneGroup, PaneLayout } from './pane-layout'

// Identifies this page load. Not persisted: a duplicated browser tab copies
// sessionStorage, and two tabs must never share an id. Workers forbid random
// values in global scope, so the server gets a fixed id.
export const writerId = singleton('writerId', () =>
  typeof window !== 'undefined' ? crypto.randomUUID() : 'server',
)

// Writer ids this page used to replace content in bulk, such as a backup
// restore. Open editors take those changes as undoable edits of their own
// instead of remote ones.
const ownWriters = singleton('ownWriters', () => new Set<string>())

/** Marks `id` as a writer of this page's own bulk edits. */
export function claimWriter(id: string) {
  ownWriters.add(id)
  return id
}

export function isOwnWriter(id: string) {
  return ownWriters.has(id)
}

// Per browser tab: which file is active and which tree nodes are collapsed.
// Kept in sessionStorage so a reload restores it without leaking to other
// tabs. The last change of any tab is also kept in localStorage, so a new
// visit opens on the file and panes that were last in use.
interface SessionState {
  activeId: string | null
  /** Collapsed tree paths, by file id. */
  collapsed: Record<string, Array<string>>
  panes?: Array<FilePaneGroup>
  /** How the panes are arranged; one row when absent. */
  layout?: PaneLayout
  /** Only the focused pane shows, taking the whole sheet. */
  zoomed?: boolean
  panelOpen: boolean
  /** The open panel takes the whole file, with its code out of sight. */
  panelOnly?: boolean
}

export const sessionStore = persistedStore<SessionState>(
  'session',
  () => sessionStorage,
  { activeId: null, collapsed: {}, panelOpen: true },
  { fallback: () => localStorage },
)

export function setActive(activeId: string | null) {
  sessionStore.setState((s) => {
    if (s.activeId === activeId) return s
    if (!activeId || !s.panes?.length) return { ...s, activeId }
    const owner = s.panes.find((p) => p.fileIds.includes(activeId))
    const target =
      owner ??
      s.panes.find((p) => p.fileIds.includes(s.activeId ?? '')) ??
      s.panes[0]
    const panes = s.panes.map((p) =>
      p.id === target.id
        ? {
            ...p,
            activeId,
            fileIds: owner ? p.fileIds : [...p.fileIds, activeId],
          }
        : p,
    )
    return { ...s, activeId, panes }
  })
}

/** Collapses (or expands) every one of `paths` in a file's tree. */
export function setCollapsed(
  fileId: string,
  paths: Iterable<string>,
  collapsed: boolean,
) {
  sessionStore.setState((s) => {
    const current = new Set(s.collapsed[fileId] ?? [])
    for (const path of paths) {
      if (collapsed) current.add(path)
      else current.delete(path)
    }
    return { ...s, collapsed: { ...s.collapsed, [fileId]: [...current] } }
  })
}

export function setPanelOpen(panelOpen: boolean) {
  sessionStore.setState((s) => ({ ...s, panelOpen }))
}

/** How a file shows: its code, code and panel together, or its panel alone. */
export type PanelView = 'code' | 'split' | 'panel'

/** The view the session's panel settings make. */
export function panelView(state: {
  panelOpen: boolean
  panelOnly?: boolean
}): PanelView {
  if (!state.panelOpen) return 'code'
  return state.panelOnly ? 'panel' : 'split'
}

/** Shows files as their code, code and panel, or the panel alone. */
export function setPanelView(view: PanelView) {
  sessionStore.setState((s) => ({
    ...s,
    panelOpen: view !== 'code',
    // Closing the panel keeps whether it showed alone, for ⌘B to bring back.
    panelOnly: view === 'code' ? s.panelOnly : view === 'panel',
  }))
}
