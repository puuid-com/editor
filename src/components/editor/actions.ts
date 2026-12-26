import { redoDepth, undoDepth } from '@codemirror/commands'

import {
  activeLanguage,
  activeVars,
  editorStore,
  getFileView,
  getText,
  getView,
  parseActive,
  revealElement,
  revealRange,
} from './editor-store'
import { parseEditor } from './parse'
import { docLanguage } from './language'
import { tagNameNear } from './syntax'
import { editorText } from './text'
import { redoIn, undoIn } from './undo'
import { copyText } from '#/components/app/clipboard'
import { notify } from '#/components/app/notice-store'
import {
  setDefaultsPreview,
  setQuickHighlight,
  setVarsPreview,
} from '#/components/app/ui-store'
import type { VarsPreview } from '#/components/app/ui-store'
import { sameName } from '#/lib/names'
import { encodeShare, ShareError } from '#/lib/share'
import { filesCollection } from '#/lib/store/files'
import { historyDepths } from '#/lib/store/history'
import { enabledDefaults } from '#/lib/store/defaults'
import { profileHighlights } from '#/lib/store/highlights'
import {
  activeFormat,
  profilesList,
  resolveProfile,
} from '#/lib/store/profiles'
import { snapshotProfile } from '#/lib/store/shared-profile'
import { variableValues } from '#/lib/store/variables'
import {
  MIME_TYPES,
  documentDefaults,
  downloadName,
  formatDocument,
  hasVariables,
  isPlain,
  languageOf,
} from '#/lib/document'
import { contentBlob } from '#/lib/image-file'
import { encodeBase64 } from '#/lib/zpl/base64'
import { downloadBlob } from '#/lib/file-io'
import { defaultSummary } from '#/lib/xml/defaults'
import { resolveVars } from '#/lib/xml/dynamic-vars'
import { diffChange } from '#/lib/xml/edit'
import { allElements, elementAt } from '#/lib/xml/locate'
import { prefixSelection, removePrefix, tagPrefixes } from '#/lib/xml/prefixes'
import { hasName, isLeaf, leafValue } from '#/lib/xml/model'
import { convertVars } from '#/lib/xml/vars'
import type { XmlError } from '#/lib/xml/model'
import type { VarStyle } from '#/lib/xml/vars'
import { m } from '#/paraglide/messages'
import type { EditorView } from '@codemirror/view'

// Commands return `true` so CodeMirror keymaps treat the key as handled.

/**
 * Undoes the latest change: the active file's text, such as a tree edit or a
 * format, or anything else, such as a pin, a colour or a profile setting.
 */
export function undoActive() {
  undoIn(getView())
}

export function redoActive() {
  redoIn(getView())
}

/** How many steps undo and redo can take from here. */
export function historyDepth() {
  const view = getView()
  const app = historyDepths(editorStore.state.fileId)
  return view
    ? {
        undo: Math.max(app.undo, undoDepth(view.state)),
        redo: Math.max(app.redo, redoDepth(view.state)),
      }
    : app
}

/** Says what the active file's error keeps from working, and leads to it. */
export function notifyProblem(message: string, error: XmlError | undefined) {
  const { fileId } = editorStore.state
  notify.error(message, {
    detail: error?.message,
    action: error && {
      label: m.notice_go_to(),
      // The offsets only make sense in the file that failed.
      run: () => {
        if (editorStore.state.fileId === fileId)
          revealRange(error.from, error.to)
      },
    },
  })
}

export function formatActive() {
  const view = getView()
  if (!view) return true
  if (activeLanguage() === 'md') {
    void formatMarkdownActive(view)
    return true
  }
  const {
    removeEmptyLines,
    joinLines,
    trimVars,
    sort,
    customOrder,
    highlightedFirst,
  } = activeFormat()
  const first = highlightedFirst
    ? profileHighlights()
        .filter((r) => r.enabled)
        .map((r) => r.tag)
    : []
  const text = editorText(view)
  const result = formatDocument(text, activeLanguage(), {
    removeEmptyLines,
    joinLines,
    trimVars,
    vars: activeVars(),
    sort,
    order: customOrder,
    first,
  })
  if (!result.ok) {
    notifyProblem(m.format_failed(), result.errors.at(0))
    return true
  }
  const change = diffChange(text, result.text)
  if (change) view.dispatch({ changes: change, userEvent: 'input.format' })
  return true
}

/** Formats a Markdown file's prose and fenced code, as Prettier and markdownlint would. */
async function formatMarkdownActive(view: EditorView) {
  const { fileId } = editorStore.state
  const doc = view.state.doc
  const text = editorText(view)
  // With Prettier and its grammars, which only this asks for.
  const { formatMarkdown } = await import('#/lib/markdown-format')
  const { text: formatted, skipped } = await formatMarkdown(text)
  // Typed over or switched away while the formatters loaded.
  if (
    getView() !== view ||
    editorStore.state.fileId !== fileId ||
    view.state.doc !== doc ||
    activeLanguage() !== 'md'
  )
    return
  const change = diffChange(text, formatted)
  if (change) view.dispatch({ changes: change, userEvent: 'input.format' })
  if (skipped > 0) notify.error(m.md_format_skipped({ count: skipped }))
}

/** Formats the active file and resolves once it is, for saving after. */
export async function formatActiveAsync() {
  const view = getView()
  if (view && activeLanguage() === 'md') await formatMarkdownActive(view)
  else formatActive()
}

/** Asks to confirm the enabled default values that would change the active file. */
export function applyDefaultsActive() {
  const view = getView()
  if (!view || isPlain(activeLanguage())) return true
  const rules = enabledDefaults()
  if (rules.length === 0) {
    notify.info(m.defaults_none())
    return true
  }
  const doc = parseActive()
  const summary = defaultSummary(doc.nodes, rules)
  if (summary.length === 0) {
    notify.info(m.defaults_unchanged())
    return true
  }
  setDefaultsPreview(summary)
  return true
}

/**
 * Writes the enabled default values into the active file, as one undo step,
 * except the rules whose keys are in `skipped`.
 */
export function commitDefaultsActive(skipped: ReadonlySet<string>) {
  const view = getView()
  if (!view) return
  const rules = enabledDefaults().filter((rule) => !skipped.has(rule.key))
  const changes = documentDefaults(parseActive(), rules)
  if (changes.length === 0) return
  view.dispatch({ changes, userEvent: 'input.defaults' })
  notify.success(m.defaults_applied({ count: changes.length }))
}

/** Add a prefix to bare names, or strip existing prefixes at the selections. */
export function editSelectedPrefixes(view: EditorView, prefix: string | null) {
  if (view.state.facet(docLanguage) !== 'xml') return
  const { changes, count } = prefixSelection(
    parseEditor(view).nodes,
    view.state.selection.ranges,
    prefix,
  )
  if (!count) {
    notify.info(prefix ? m.prefix_no_bare() : m.prefix_no_selected())
    return
  }
  view.dispatch({ changes, userEvent: 'input.prefix' })
  notify.success(m.prefix_changed({ count }))
}

/** Tag prefixes in the active XML file, with how many tags use each. */
export function activeTagPrefixes() {
  if (activeLanguage() !== 'xml') return []
  return tagPrefixes(parseActive().nodes)
}

/** Drops `prefix:` from every tag in the active XML file, as one undo step. */
export function removePrefixActive(prefix: string) {
  const view = getView()
  if (!view || activeLanguage() !== 'xml') return
  const { changes, count } = removePrefix(parseActive().nodes, prefix)
  if (count === 0) {
    notify.info(m.prefix_none())
    return
  }
  view.dispatch({ changes, userEvent: 'input.prefix' })
  notify.success(m.prefix_removed({ prefix, count }))
}

/**
 * Fills in the active file's variables: plain ones from the file's profile,
 * dynamic ones such as `<<$randomInt>>` with generated values. Asks to
 * confirm before the file is changed.
 */
export function resolveVarsActive() {
  const view = getView()
  const { fileId } = editorStore.state
  const language = activeLanguage()
  if (!view || !fileId || !hasVariables(language) || !activeVars()) return true
  const doc = view.state.doc
  // Faker is large and only needed here, so it loads on first use.
  void import('@faker-js/faker/locale/en').then(({ faker }) => {
    const file = filesCollection.get(fileId)
    if (
      !file ||
      getView() !== view ||
      editorStore.state.fileId !== fileId ||
      view.state.doc !== doc ||
      activeLanguage() !== language
    )
      return
    // Only errors the values brought in are worth a warning.
    const wasValid = parseActive().errors.length === 0
    const original = editorText(view)
    const result = resolveVars(original, {
      faker,
      now: new Date(),
      values: variableValues(file.profileId),
    })
    if (result.count === 0) {
      notify.info(
        result.unresolved > 0
          ? m.vars_resolve_none_set({ count: result.unresolved })
          : m.vars_resolve_none(),
      )
      return
    }
    setVarsPreview({ fileId: file.id, original, wasValid, ...result })
  })
  return true
}

/** Writes the confirmed values into the file, as one undo step. */
export function commitVarsPreview({
  fileId,
  original,
  text,
  count,
  unresolved,
  wasValid,
}: VarsPreview) {
  const view = getView()
  // The preview was made from this file's text, so it only applies there.
  if (!view || editorStore.state.fileId !== fileId) return
  const current = editorText(view)
  if (current !== original) {
    notify.info(m.vars_preview_stale())
    return
  }
  const change = diffChange(current, text)
  if (change) view.dispatch({ changes: change, userEvent: 'input.vars' })
  // Values are written as is, so one with `<` or `&` can break the markup.
  const error = wasValid ? parseActive(text).errors.at(0) : undefined
  const message =
    unresolved > 0
      ? m.vars_resolved_partly({ count, unresolved })
      : m.vars_resolved({ count })
  if (error) {
    notifyProblem(m.vars_resolved_invalid({ message }), error)
    return
  }
  notify.success(message)
}

/** Rewrites every variable in the active file in `style`, as one undo step. */
export function convertVarsActive(style: VarStyle) {
  const view = getView()
  if (!view || !hasVariables(activeLanguage()) || !activeVars()) return
  const text = editorText(view)
  const result = convertVars(text, style)
  if (result.count === 0) {
    notify.info(m.vars_convert_none())
    return
  }
  const change = diffChange(text, result.text)
  if (change) view.dispatch({ changes: change, userEvent: 'input.vars' })
  notify.success(m.vars_converted({ count: result.count }))
}

/** Leaf element at `pos` with its current text, if any. */
export function leafAt(pos: number) {
  const el = elementAt(editorStore.state.doc.nodes, pos)
  return el && isLeaf(el) && hasName(el)
    ? { name: el.name, value: leafValue(el) }
    : null
}

export function downloadFile(id: string) {
  const file = filesCollection.get(id)
  if (!file) return
  // The editor holds edits that may not be saved yet.
  const active = editorStore.state.fileId === id && getView() !== null
  const content = active ? getText() : file.content
  const language = active ? activeLanguage() : languageOf(file.name, content)
  downloadBlob(
    contentBlob(content, MIME_TYPES[language]),
    downloadName(file.name, language),
  )
}

/** The file's text, with the edits its editor holds that may not be saved yet. */
function currentText(id: string) {
  const view = getFileView(id)
  return view ? editorText(view) : filesCollection.get(id)?.content
}

/** Copies the file's text. */
export async function copyFile(id: string) {
  const text = currentText(id)
  if (text !== undefined) await copyText(text)
}

/** Copies the file's text as base64, the way many APIs carry a payload. */
export async function copyFileBase64(id: string) {
  const text = currentText(id)
  if (text !== undefined) await copyText(encodeBase64(text))
}

/** Tag name or JSON key under the cursor, else the element the cursor is in. */
function tagAtCursor(view: EditorView) {
  const pos = view.state.selection.main.head
  const near = tagNameNear(view.state, pos)
  if (near) return near
  const el = elementAt(editorStore.state.doc.nodes, pos)
  return el && hasName(el) ? { name: el.name, at: pos } : null
}

/** Opens the colour picker for the tag at the cursor. */
export function highlightAtCursor() {
  const view = getView()
  if (!view || isPlain(activeLanguage())) return true
  const tag = tagAtCursor(view)
  const coords = tag && view.coordsAtPos(tag.at)
  if (!tag || !coords) {
    notify.info(m.highlight_no_tag())
    return true
  }
  setQuickHighlight({ tag: tag.name, x: coords.left, y: coords.bottom })
  return true
}

/** Elements named `tag`, prefixes aside, in document order. */
function tagMatches(tag: string) {
  return allElements(editorStore.state.doc.nodes).filter(
    (el) => hasName(el) && sameName(el.name, tag),
  )
}

/**
 * Steps through the elements named `tag`: starts at the first one, then each
 * call moves to the next, wrapping back to the first after the last.
 */
export function cycleTag(tag: string) {
  const matches = tagMatches(tag)
  if (matches.length === 0) return
  const i = matches.findIndex((el) => el.from === editorStore.state.pos)
  revealElement(matches[(i + 1) % matches.length], true)
}

/** Moves the cursor to the next (or previous) element named `tag`, wrapping. */
export function revealTag(tag: string, direction: 1 | -1) {
  const matches = tagMatches(tag)
  if (matches.length === 0) return
  const pos = editorStore.state.pos
  const target =
    direction === 1
      ? (matches.find((el) => el.from > pos) ?? matches[0])
      : ([...matches].reverse().find((el) => el.from < pos) ??
        matches[matches.length - 1])
  revealElement(target, true)
}

/**
 * Copies a link that carries the active file, compressed, in its fragment,
 * with its profile unless left out. Resolves to whether it was copied.
 */
export async function copyShareLink({
  profile = true,
  variables = true,
}: { profile?: boolean; variables?: boolean } = {}) {
  const { fileId } = editorStore.state
  const file = fileId ? filesCollection.get(fileId) : undefined
  if (!file) return false
  const shared = profile
    ? snapshotProfile(
        resolveProfile(profilesList(), file.profileId)?.id ?? '',
        {
          variables,
        },
      )
    : undefined
  try {
    const hash = await encodeShare({
      name: file.name,
      content: getView() ? getText() : file.content,
      zplSettings: file.zplSettings,
      profile: shared,
    })
    const { origin, pathname } = window.location
    await navigator.clipboard.writeText(origin + pathname + hash)
    notify.success(m.share_copied(), {
      detail: shared
        ? m.share_copied_profile_detail({ name: shared.name })
        : m.share_copied_detail(),
    })
    return true
  } catch (error) {
    notify.error(
      error instanceof ShareError ? m.share_too_large() : m.share_failed(),
    )
    return false
  }
}
