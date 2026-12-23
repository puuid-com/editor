import {
  acceptCompletion,
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
} from '@codemirror/autocomplete'
import { defaultKeymap, indentWithTab } from '@codemirror/commands'
import {
  bracketMatching,
  foldKeymap,
  indentOnInput,
  indentUnit,
  syntaxTree,
} from '@codemirror/language'
import { linter } from '@codemirror/lint'
import { highlightSelectionMatches } from '@codemirror/search'
import {
  Compartment,
  EditorState,
  Facet,
  Prec,
  StateEffect,
  StateField,
} from '@codemirror/state'
import {
  Decoration,
  EditorView,
  MatchDecorator,
  ViewPlugin,
  crosshairCursor,
  drawSelection,
  dropCursor,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
  placeholder,
  rectangularSelection,
  tooltips,
} from '@codemirror/view'

import {
  dynamicVarCompletions,
  varHasValue,
  varTooltip,
  varValues,
  varValuesFacet,
} from './dynamic-vars'
import { docLanguage, docVars } from './language'
import { fileIdField } from './file-id'
import { parseEditor } from './parse'
import { shortenLongValues } from './long-values'
import { soapDisplay } from './soap-namespaces'
import { zplLinks } from './zpl-links'
import { zplBase64Input } from '#/components/zpl/editor-support'
import { pasteOverStarter, pastedWhole } from './paste'
import { findInFile, findKeymap } from './find'
import { searchPhrases } from './search'
import { namesParent, treeChanged } from './syntax'
import { tagHighlights } from './tag-highlights'
import { editorHistory, historyKeys } from './undo'
import { wordWrap } from './word-wrap'
import { editorTheme } from './theme'
import { hasVariables } from '#/lib/document'
import { defaultMatches } from '#/lib/xml/defaults'
import { varName, varRegExp } from '#/lib/xml/vars'
import { m } from '#/paraglide/messages'
import type { Extension, Range } from '@codemirror/state'
import type {
  DecorationSet,
  KeyBinding,
  Rect,
  ViewUpdate,
} from '@codemirror/view'
import type { DefaultMatch, DefaultRule } from '#/lib/xml/defaults'
import type { XmlDocument } from '#/lib/xml/model'

// Variables without a value in the profile look different, so it's clear
// which ones ⇧⌥V would leave as written.
const varDecorator = new MatchDecorator({
  regexp: varRegExp(),
  decoration: (match, view) => {
    const values = view.state.facet(varValuesFacet)
    const name = varName(match)
    return Decoration.mark({
      class: varHasValue(name, values)
        ? 'cm-var var-chip'
        : 'cm-var var-chip var-unset',
      attributes: { title: varTooltip(name, values) },
    })
  },
})

// In a file whose variables are off, `<<` is just text.
function noVars(state: EditorState) {
  return !hasVariables(state.facet(docLanguage)) || !state.facet(docVars)
}

function varMarks(view: EditorView) {
  return noVars(view.state) ? Decoration.none : varDecorator.createDeco(view)
}

const varHighlighter = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet
    constructor(view: EditorView) {
      this.decorations = varMarks(view)
    }
    update(update: ViewUpdate) {
      const { state, startState } = update
      this.decorations = noVars(state)
        ? Decoration.none
        : startState.facet(varValuesFacet) === state.facet(varValuesFacet) &&
            startState.facet(docLanguage) === state.facet(docLanguage) &&
            startState.facet(docVars)
          ? varDecorator.updateDeco(update, this.decorations)
          : varDecorator.createDeco(update.view)
    }
  },
  { decorations: (v) => v.decorations },
)

const parentMark = Decoration.mark({ class: 'cm-tag-parent' })

function buildParentTags(view: EditorView): DecorationSet {
  const tree = syntaxTree(view.state)
  const marks: Array<Range<Decoration>> = []
  for (const { from, to } of view.visibleRanges) {
    tree.iterate({
      from,
      to,
      enter(node) {
        // Only a name can mark a parent: the rest need no node made for them.
        if (
          (node.name === 'TagName' || node.name === 'PropertyName') &&
          namesParent(node.node)
        )
          marks.push(parentMark.range(node.from, node.to))
      },
    })
  }
  return Decoration.set(marks, true)
}

/** Sets container tags apart from leaf tags so the nesting reads at a glance. */
const parentTags = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet
    constructor(view: EditorView) {
      this.decorations = buildParentTags(view)
    }
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged || treeChanged(update)) {
        this.decorations = buildParentTags(update.view)
      }
    }
  },
  {
    // Highest precedence keeps the mark innermost, inside the syntax span, so
    // its colour wins there while user highlight inks still wrap over it.
    provide: (plugin) =>
      Prec.highest(
        EditorView.decorations.of(
          (view) => view.plugin(plugin)?.decorations ?? Decoration.none,
        ),
      ),
  },
)

/** Enabled default-value rules, for marking values that already match. */
const defaultRulesFacet = Facet.define<
  ReadonlyArray<DefaultRule>,
  ReadonlyArray<DefaultRule>
>({
  combine: (values) => values.at(-1) ?? [],
})

const defaultRulesCompartment = new Compartment()

/** Effect that swaps in new default-value rules. */
export function setDefaultRules(rules: ReadonlyArray<DefaultRule>) {
  return defaultRulesCompartment.reconfigure(defaultRulesFacet.of(rules))
}

const setDefaultMarks = StateEffect.define<Array<DefaultMatch>>()

// Built from the parsed model, so it only refreshes when the linter parses.
// In between, the marks follow edits.
const defaultMarks = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(marks, tr) {
    marks = marks.map(tr.changes)
    for (const effect of tr.effects) {
      if (!effect.is(setDefaultMarks)) continue
      marks = Decoration.set(
        effect.value.map(({ key, from, to, differs }) =>
          (differs
            ? Decoration.mark({ class: 'default-differs' })
            : Decoration.mark({
                class: 'cm-default default-chip',
                attributes: { title: m.default_tooltip({ key }) },
              })
          ).range(from, to),
        ),
        true,
      )
    }
    return marks
  },
  provide: (field) => EditorView.decorations.from(field),
})

/**
 * Docks the completion info beside the list, top-aligned and at least as
 * tall, so the two read as one panel. Drops below when neither side fits.
 */
function dockInfo(
  view: EditorView,
  list: Rect,
  _option: Rect,
  info: Rect,
  space: Rect,
) {
  const width = info.right - info.left
  // Rects are on screen; styles are in the editor's own, possibly scaled, px.
  const height = (list.bottom - list.top) / view.scaleY
  const right = space.right - list.right >= width
  if (right || list.left - space.left >= width) {
    return {
      style: `top: -1px; min-height: ${height}px`,
      class: right ? 'cm-completionInfo-right' : 'cm-completionInfo-left',
    }
  }
  return {
    style: `top: ${height - 1}px; left: -1px; width: ${(list.right - list.left) / view.scaleX}px`,
    class: 'cm-completionInfo-below',
  }
}

/**
 * Line numbers. The draft editor shows them too, so its text starts where the
 * file's editor puts it. Fold and lint gutters come with the language.
 */
export function editorGutters(): Extension {
  return [lineNumbers(), highlightActiveLineGutter()]
}

export interface EditorCallbacks {
  onParse: (fileId: string, doc: XmlDocument) => void
  onChange: (fileId: string, update: ViewUpdate) => void
  onCursor: (update: ViewUpdate) => void
  /** Content pasted into an empty file, or over all of one. */
  onPasteWhole: (fileId: string, text: string) => void
  keys: ReadonlyArray<KeyBinding>
}

/** Everything an editor state needs; shared by all files. */
export function editorExtensions(
  callbacks: EditorCallbacks,
  highlights: ReadonlyMap<string, string>,
  defaults: ReadonlyArray<DefaultRule>,
  values: ReadonlyMap<string, string>,
  shortenAt: number,
): Extension {
  return [
    editorGutters(),
    highlightSpecialChars(),
    editorHistory(),
    EditorState.allowMultipleSelections.of(true),
    drawSelection(),
    dropCursor(),
    indentOnInput(),
    indentUnit.of('  '),
    bracketMatching(),
    closeBrackets(),
    // Tooltips live in the body so the completion info can overlap the side
    // panel instead of hiding under it.
    tooltips({
      parent: typeof document === 'undefined' ? undefined : document.body,
    }),
    autocompletion({ icons: false, positionInfo: dockInfo }),
    dynamicVarCompletions,
    varValues(values),
    rectangularSelection(),
    crosshairCursor(),
    highlightActiveLine(),
    highlightSelectionMatches(),
    placeholder(m.editor_placeholder()),
    zplBase64Input,
    pasteOverStarter,
    editorTheme(),
    wordWrap(),
    parentTags,
    varHighlighter,
    tagHighlights(highlights),
    defaultRulesCompartment.of(defaultRulesFacet.of(defaults)),
    defaultMarks,
    shortenLongValues(shortenAt),
    soapDisplay(),
    zplLinks(),
    // The linter doubles as the parse loop: it runs after typing pauses and
    // publishes the model the tree and status bar read.
    linter(
      (view) => {
        const fileId = view.state.field(fileIdField)
        const doc = parseEditor(view)
        callbacks.onParse(fileId, doc)
        const marks = defaultMatches(
          doc.nodes,
          view.state.facet(defaultRulesFacet),
        )
        // Without rules there is nothing to mark, nor a transaction to make.
        if (marks.length > 0 || view.state.field(defaultMarks).size > 0)
          view.dispatch({ effects: setDefaultMarks.of(marks) })
        return doc.errors.map((error) => ({
          from: error.from,
          to: Math.min(error.to, view.state.doc.length),
          severity: 'error' as const,
          message: error.message,
        }))
      },
      {
        delay: 150,
        // New rules need a fresh parse to mark matching values, and a new
        // language, or variables turned on or off, one to drop errors only
        // the old reading had.
        needsRefresh: (update) =>
          update.startState.facet(defaultRulesFacet) !==
            update.state.facet(defaultRulesFacet) ||
          update.startState.facet(docLanguage) !==
            update.state.facet(docLanguage) ||
          update.startState.facet(docVars) !== update.state.facet(docVars),
      },
    ),
    EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        const fileId = update.state.field(fileIdField)
        callbacks.onChange(fileId, update)
        const pasted = update.transactions
          .map(pastedWhole)
          .filter(Boolean)
          .at(-1)
        if (pasted) callbacks.onPasteWhole(fileId, pasted)
      }
      if (update.docChanged || update.selectionSet) callbacks.onCursor(update)
    }),
    findInFile(),
    searchPhrases(),
    keymap.of([
      ...callbacks.keys,
      ...closeBracketsKeymap,
      // First, so Escape closes the find bar before it clears the selection.
      ...findKeymap,
      ...defaultKeymap,
      ...historyKeys,
      ...foldKeymap,
      ...completionKeymap,
      // Tab accepts an open completion before falling back to indenting.
      { key: 'Tab', run: acceptCompletion },
      indentWithTab,
    ]),
  ]
}
