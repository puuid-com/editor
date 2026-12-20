import { simplifySelection } from '@codemirror/commands'
import { Suspense, lazy } from 'react'
import { useSelector } from '@tanstack/react-store'

import { CenterMenu } from './CenterMenu'
import { MarkdownLiveToggle } from './MarkdownLiveToggle'
import { StatusNotice } from './StatusNotice'
import { uiStore } from './ui-store'
import { editorStore, getView } from '#/components/editor/editor-store'
import { HighlightsBar } from '#/components/highlights/HighlightsBar'
import { Button } from '#/components/ui/button'
import { Kbd } from '#/components/ui/kbd'
import { useFileEmpty } from '#/hooks/use-files'
import { isPlain } from '#/lib/document'
import { m } from '#/paraglide/messages'

const ZplStatusControls = lazy(() =>
  import('#/components/zpl/status-controls').then((mod) => ({
    default: mod.ZplStatusControls,
  })),
)

/**
 * The line under the sheets, on the app's frame: the draft's controls or the
 * highlights on the left, the latest notice in the free space, and on the
 * right the settings of the file's type, like a note's live preview or a
 * label's size. What there is to do with a file is in its card.
 */
export function StatusBar({
  leading,
  settings = false,
}: {
  /** Controls for the editor's state when there is no file, before the rest. */
  leading?: React.ReactNode
  /** The settings page covers the focused file: only notices show. */
  settings?: boolean
}) {
  const activeId = useSelector(editorStore, (s) => s.fileId)
  // An empty file has no type yet, so nothing to highlight, format or set up.
  const empty = useFileEmpty(activeId)
  const typed = !!activeId && !empty
  const language = useSelector(editorStore, (s) => s.doc.language)
  // Only XML, JSON and flat files have tags to highlight.
  const plain = isPlain(language)

  const footer =
    'flex h-12 shrink-0 items-center gap-1 overflow-x-auto px-1.5 text-[11px] whitespace-nowrap text-muted-foreground [scrollbar-width:none] max-md:border-t max-md:bg-background md:h-9'
  if (settings)
    return (
      <footer className={footer}>
        <StatusNotice />
      </footer>
    )

  return (
    <footer className={footer}>
      {leading}
      <CursorCount />
      {typed && !plain && <HighlightsBar />}
      <StatusNotice local={language !== 'zpl'} />
      {typed && language === 'zpl' && (
        <Suspense>
          <ZplStatusControls fileId={activeId} />
        </Suspense>
      )}
      {activeId && language === 'md' && (
        <>
          <MarkdownLiveToggle />
          <CenterMenu />
        </>
      )}
    </footer>
  )
}

/** Only appears during a multi-cursor edit, including on touch screens. */
function CursorCount() {
  const count = useSelector(editorStore, (s) => s.cursors)
  const comparing = useSelector(uiStore, (s) => s.compare !== null)
  if (count < 2 || comparing) return null
  return (
    <Button
      variant="ghost"
      size="xs"
      className="text-foreground tabular-nums max-md:h-11"
      title={m.edit_single_cursor()}
      onClick={() => {
        const view = getView()
        if (!view) return
        simplifySelection(view)
        view.focus()
      }}
    >
      {m.edit_cursors({ count })}
      <Kbd>Esc</Kbd>
      <span className="sr-only">{m.edit_single_cursor()}</span>
    </Button>
  )
}
