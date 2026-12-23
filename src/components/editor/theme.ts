import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { EditorView } from '@codemirror/view'
import { tags as t } from '@lezer/highlight'

import { codeSize } from './code-font'
import { csvColumnTags } from './csv-language'

// Colours come from CSS tokens, so one theme serves light and dark.
const theme = EditorView.theme({
  '&': {
    height: '100%',
    // Keeps gutter and marker z-indexes from escaping above dialogs.
    isolation: 'isolate',
    color: 'var(--foreground)',
    backgroundColor: 'var(--background)',
    // Fuller strokes than the page's thin `antialiased`, which made code
    // hard to read on a Mac.
    '-webkit-font-smoothing': 'auto',
    '-moz-osx-font-smoothing': 'auto',
  },
  '.cm-scroller': {
    fontFamily: 'var(--font-mono)',
    lineHeight: '1.65',
  },
  '.cm-content': { caretColor: 'var(--foreground)', padding: '12px 0' },
  '.cm-line': { padding: '0 16px 0 8px' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--foreground)' },
  '&.cm-focused': { outline: 'none' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection':
    { backgroundColor: 'var(--syntax-selection)' },
  '.cm-activeLine': { backgroundColor: 'var(--syntax-active-line)' },
  '.cm-gutters': {
    backgroundColor: 'var(--background)',
    color: 'var(--syntax-gutter)',
    border: 'none',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'transparent',
    color: 'var(--foreground)',
  },
  '.cm-lineNumbers .cm-gutterElement': { padding: '0 8px 0 16px' },
  '.cm-foldGutter .cm-gutterElement': {
    color: 'var(--syntax-gutter)',
    cursor: 'pointer',
  },
  '.cm-foldPlaceholder': {
    backgroundColor: 'var(--muted)',
    border: 'none',
    color: 'var(--muted-foreground)',
    padding: '0 6px',
    borderRadius: '9999px',
  },
  '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': {
    backgroundColor: 'var(--syntax-match)',
    outline: 'none',
  },
  '.cm-selectionMatch': { backgroundColor: 'var(--syntax-match)' },
  '.cm-searchMatch': {
    backgroundColor: 'color-mix(in oklch, var(--hl-amber) 30%, transparent)',
    outline: '1px solid color-mix(in oklch, var(--hl-amber) 60%, transparent)',
  },
  '.cm-searchMatch.cm-searchMatch-selected': {
    backgroundColor: 'color-mix(in oklch, var(--hl-amber) 65%, transparent)',
    outlineColor: 'var(--hl-amber)',
  },
  '.cm-find': { fontFamily: 'var(--font-sans)' },
  // Every match in the file, along the scrollbar.
  '.cm-find-marks': {
    position: 'absolute',
    right: '0',
    width: '8px',
    overflow: 'hidden',
    pointerEvents: 'none',
    zIndex: '1',
  },
  '.cm-find-marks > div': {
    position: 'absolute',
    right: '1px',
    width: '6px',
    height: '2px',
    borderRadius: '1px',
    backgroundColor: 'var(--hl-amber)',
  },
  '.cm-tooltip': {
    backgroundColor: 'var(--popover)',
    color: 'var(--popover-foreground)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius-md)',
    fontSize: '12px',
    overflow: 'hidden',
  },
  // The info panel hangs outside the list, so only the list clips.
  '.cm-tooltip.cm-tooltip-autocomplete': { overflow: 'visible' },
  '.cm-tooltip.cm-tooltip-autocomplete > ul': {
    padding: '4px',
    minWidth: '200px',
    maxHeight: '15rem',
    borderRadius: 'inherit',
    fontFamily: 'var(--font-mono)',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li': {
    padding: '0 8px',
    lineHeight: '28px',
    borderRadius: 'var(--radius-sm)',
    color: 'var(--muted-foreground)',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': {
    backgroundColor: 'var(--secondary)',
    color: 'var(--muted-foreground)',
  },
  '.cm-completionMatchedText': {
    textDecoration: 'none',
    color: 'var(--foreground)',
    fontWeight: '500',
  },
  '.cm-completionDetail': {
    fontStyle: 'normal',
    fontFamily: 'var(--font-sans)',
    color: 'var(--muted-foreground)',
  },
  '.cm-tooltip.cm-completionInfo': {
    width: '264px',
    padding: '12px 14px',
    whiteSpace: 'normal',
    fontFamily: 'var(--font-sans)',
  },
  // Square the corners where the list and the info panel meet.
  '.cm-tooltip-autocomplete:has(> .cm-completionInfo-right)': {
    borderTopRightRadius: '0',
    borderBottomRightRadius: '0',
  },
  '.cm-completionInfo.cm-completionInfo-right': {
    borderTopLeftRadius: '0',
    borderBottomLeftRadius: '0',
  },
  '.cm-tooltip-autocomplete:has(> .cm-completionInfo-left)': {
    borderTopLeftRadius: '0',
    borderBottomLeftRadius: '0',
  },
  '.cm-completionInfo.cm-completionInfo-left': {
    borderTopRightRadius: '0',
    borderBottomRightRadius: '0',
  },
  '.cm-varInfo': { display: 'flex', flexDirection: 'column', gap: '10px' },
  '.cm-varInfo-name': {
    fontFamily: 'var(--font-mono)',
    color: 'var(--foreground)',
  },
  '.cm-varInfo-description': {
    color: 'var(--muted-foreground)',
    lineHeight: '1.5',
  },
  '.cm-varInfo-label': {
    marginBottom: '-6px',
    fontSize: '11px',
    color: 'var(--muted-foreground)',
  },
  '.cm-varInfo-preview': {
    padding: '6px 8px',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius-sm)',
    backgroundColor: 'var(--background)',
    fontFamily: 'var(--font-mono)',
    color: 'var(--foreground)',
    overflowWrap: 'anywhere',
  },
  '.cm-varInfo-context': { color: 'var(--muted-foreground)' },
  '.cm-diagnostic': { padding: '6px 10px', borderLeftWidth: '3px' },
  '.cm-diagnostic-error': { borderLeftColor: 'var(--destructive)' },
  '.cm-lintRange-error': {
    backgroundImage: 'none',
    textDecoration: 'underline wavy var(--destructive)',
    textUnderlineOffset: '3px',
    textDecorationSkipInk: 'none',
  },
  '.cm-lint-marker-error': { content: 'none' },
  '.cm-panels': {
    backgroundColor: 'var(--background)',
    color: 'var(--foreground)',
  },
  '.cm-panels.cm-panels-top': { borderBottom: '1px solid var(--border)' },
  '.cm-panels.cm-panels-bottom': { borderTop: '1px solid var(--border)' },
  '.cm-panel.cm-goto-line': {
    padding: '8px 24px 8px 12px',
    fontFamily: 'var(--font-sans)',
    fontSize: '12px',
  },
  '.cm-panel.cm-goto-line label': {
    fontSize: '12px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
  },
  '.cm-panel .cm-textfield, .cm-panel .cm-button': {
    fontSize: '12px',
    borderRadius: 'var(--radius-sm)',
    border: '1px solid var(--input)',
    backgroundColor: 'var(--background)',
    color: 'var(--foreground)',
    backgroundImage: 'none',
  },
  // Middle of a shortened value: its size, which expands it, and a copy button.
  '.cm-long-value': {
    display: 'inline-flex',
    alignItems: 'center',
    margin: '0 4px',
    borderRadius: '9999px',
    backgroundColor: 'var(--muted)',
    color: 'var(--muted-foreground)',
    fontSize: '11px',
    lineHeight: '17px',
    verticalAlign: '1px',
  },
  '.cm-long-value button': {
    display: 'inline-flex',
    alignItems: 'center',
    height: '17px',
    padding: '0 6px',
    border: 'none',
    borderRadius: '9999px',
    background: 'none',
    color: 'inherit',
    font: 'inherit',
    cursor: 'pointer',
    gap: '2px',
  },
  '.cm-long-value button:hover': { color: 'var(--foreground)' },
  '.cm-long-value button:focus-visible': {
    outline: '1px solid var(--ring)',
  },
  '.cm-long-value .cm-long-value-copy': {
    paddingLeft: '0',
  },
  '.cm-long-value svg': { width: '12px', height: '12px' },
  '.cm-zpl-link': {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '2px',
    height: '17px',
    margin: '0 4px',
    padding: '0 6px',
    borderRadius: '9999px',
    backgroundColor: 'var(--muted)',
    color: 'var(--muted-foreground)',
    fontSize: '11px',
    lineHeight: '17px',
    textDecoration: 'none',
    verticalAlign: '1px',
  },
  '.cm-zpl-link:hover': { color: 'var(--foreground)' },
  '.cm-zpl-link:focus-visible': { outline: '1px solid var(--ring)' },
  '.cm-zpl-link svg': { width: '12px', height: '12px' },
  // SQL roles, after the usual SQL editor colours.
  '.cm-sql-keyword': { color: 'var(--sql-keyword)' },
  '.cm-sql-function': { color: 'var(--sql-function)' },
  '.cm-sql-string': { color: 'var(--sql-string)' },
  '.cm-sql-number': { color: 'var(--sql-number)' },
  '.cm-sql-literal': { color: 'var(--sql-literal)' },
  '.cm-sql-comment': { color: 'var(--sql-comment)', fontStyle: 'italic' },
  '.cm-sql-operator': { color: 'var(--sql-operator)' },
  '.cm-sql-table': { color: 'var(--sql-table)', fontWeight: '500' },
  '.cm-sql-alias': { color: 'var(--sql-alias)' },
  '.cm-sql-column': { color: 'var(--sql-column)' },
})

/** One colour per column of a delimited file, in order. */
const CSV_COLUMNS = [
  'var(--sql-keyword)',
  'var(--sql-string)',
  'var(--sql-table)',
  'var(--sql-alias)',
  'var(--sql-number)',
  'var(--sql-comment)',
]

export const highlightStyle = HighlightStyle.define([
  ...csvColumnTags.map((tag, i) => ({ tag, color: CSV_COLUMNS[i] })),
  // Leaf colour; tags that contain elements are re-inked by `parentTags`.
  { tag: t.tagName, color: 'var(--syntax-leaf)' },
  { tag: t.attributeName, color: 'var(--syntax-attr)' },
  { tag: t.attributeValue, color: 'var(--syntax-value)' },
  { tag: [t.angleBracket, t.definitionOperator], color: 'var(--syntax-punct)' },
  { tag: t.character, color: 'var(--syntax-entity)' },
  { tag: t.blockComment, color: 'var(--syntax-comment)', fontStyle: 'italic' },
  {
    tag: [t.processingInstruction, t.documentMeta, t.special(t.string)],
    color: 'var(--syntax-meta)',
  },
  { tag: t.invalid, color: 'var(--destructive)' },
  // JSON
  { tag: t.propertyName, color: 'var(--syntax-leaf)' },
  { tag: t.string, color: 'var(--syntax-value)' },
  { tag: [t.number, t.bool, t.null], color: 'var(--sql-number)' },
  {
    tag: [t.separator, t.brace, t.squareBracket],
    color: 'var(--syntax-punct)',
  },
])

/** The editor's look, at the text size chosen in Settings. */
export const editorTheme = () => [
  theme,
  syntaxHighlighting(highlightStyle),
  codeSize(),
]
