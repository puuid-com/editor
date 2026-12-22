import { Compartment, StateEffect } from '@codemirror/state'
import { EditorView } from '@codemirror/view'

import { DEFAULT_CODE_SIZE } from '#/lib/code-font'
import { defaultCentered } from '#/lib/md-center'
import { persistedStore } from '#/lib/store/persist'
import type { PanelSide } from '#/lib/panel-side'

const AUTO_SIDE = 'auto' as PanelSide

export type DiffLayout = 'split' | 'unified'

const SPLIT = 'split' as DiffLayout

// Editor preferences shared by every file and kept across reloads.
export const editorPrefs = persistedStore(
  'editor-preferences',
  () => localStorage,
  {
    /** Soft wrapping in every file but Markdown, which always wraps. */
    wordWrap: false,
    syncScroll: false,
    codeFont: 'geist-mono',
    codeSize: DEFAULT_CODE_SIZE,
    /** Markdown renders in the editor, as Obsidian's live preview, with no preview panel. */
    markdownLive: false,
    /** Markdown blocks shown in the middle of the page instead of at the start. */
    centered: defaultCentered,
    /** The sidebar sits right of the files instead of left. */
    sidebarRight: false,
    /** Where the structure, preview and label panels sit beside the code. */
    panelSide: AUTO_SIDE,
    /** Comparisons side by side, or in one column, where there's room. */
    diffLayout: SPLIT,
  },
  { undoable: true },
)

/** Turns soft wrapping of long lines on or off in every editor. */
export function toggleWordWrap() {
  editorPrefs.setState((s) => ({ ...s, wordWrap: !s.wordWrap }))
}

/** Turns soft wrapping on or off in every editor. */
export function setWordWrapPref(on: boolean) {
  editorPrefs.setState((s) => ({ ...s, wordWrap: on }))
}

/** Puts the sidebar right of the sheet, or left. */
export function setSidebarRight(right: boolean) {
  editorPrefs.setState((s) => ({ ...s, sidebarRight: right }))
}

/** Docks the side panel on an edge of the code, or by the room there is. */
export function setPanelSide(panelSide: PanelSide) {
  editorPrefs.setState((s) => ({ ...s, panelSide }))
}

/** Shows comparisons side by side or in one column. */
export function setDiffLayout(diffLayout: DiffLayout) {
  editorPrefs.setState((s) => ({ ...s, diffLayout }))
}

/** Moves the sidebar to the other side of the sheet. */
export function toggleSidebarSide() {
  editorPrefs.setState((s) => ({ ...s, sidebarRight: !s.sidebarRight }))
}

/** Toggles live preview in every editor, and the preview panel with it. */
export function toggleMarkdownLive() {
  editorPrefs.setState((s) => ({ ...s, markdownLive: !s.markdownLive }))
}

/**
 * Switches live preview on or off in an editor. Kept here rather than with
 * the preview: Markdown's support loads apart from the editor, which sends
 * this to every file either way.
 */
export const setMarkdownLive = StateEffect.define<boolean>()

const wrapCompartment = new Compartment()

/** The wrap extension, starting from the stored preference. */
export function wordWrap() {
  return wrapCompartment.of(wrapping(editorPrefs.state.wordWrap))
}

/** Effect that switches an editor's wrapping to `on`. */
export function setWordWrap(on: boolean) {
  return wrapCompartment.reconfigure(wrapping(on))
}

function wrapping(on: boolean) {
  return on ? EditorView.lineWrapping : []
}
