import { ImagePreview } from '#/components/image/ImagePreview'
import {
  Fragment,
  Suspense,
  lazy,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useSelector } from '@tanstack/react-store'
import { CodeEditor } from '#/components/editor/CodeEditor'
import { editorPrefs } from '#/components/editor/word-wrap'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '#/components/ui/resizable'
import { useElementSize } from '#/hooks/use-element-size'
import { useFileContent, useFileKind } from '#/hooks/use-files'
import type { WorkspaceFile } from '#/hooks/use-files'
import { ROOMY_WIDTH, panelEdge } from '#/lib/panel-side'
import { sessionStore, setActive } from '#/lib/store/session'
import { setSettingsActive, settingsPane, settingsTab } from './settings-tab'
import { SidePanel } from './SidePanel'
import {
  canDropTab,
  dropPane,
  dropTab,
  savePanes,
  saveSplitSizes,
} from './panes'
import { endPaneDrag, paneDrag } from './pane-drag'
import { PanelFrame } from './PanelFrame'
import { PanelSplit } from './PanelSplit'
import { CLASP_WIDTH } from './seam'
import { AppHeader } from './AppHeader'
import { Clasp } from './Clasp'
import { lazyPart } from '#/lib/lazy'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { PasteBar } from './PasteBar'
import {
  coverPane,
  edgePane,
  layoutKey,
  layoutPanes,
  normalizeWorkspace,
  paneSeams,
  paneWidths,
} from '#/lib/store/pane-layout'
import type {
  FilePaneGroup,
  PaneEdge,
  PaneLayout,
  PaneSeam,
} from '#/lib/store/pane-layout'
import type { HeaderSeams } from './seam'
import type { DocLanguage } from '#/lib/xml/model'
import type { PaneZone } from './panes'

const SettingsPage = lazyPart(() =>
  import('./on-demand').then((mod) => mod.SettingsPage),
)
const ZplPane = lazy(() =>
  import('#/components/zpl/ZplPane').then((mod) => ({ default: mod.ZplPane })),
)
const MarkdownPreview = lazy(() =>
  import('#/components/markdown/MarkdownPreview').then((mod) => ({
    default: mod.MarkdownPreview,
  })),
)
const CompareView = lazy(() =>
  import('#/components/compare/CompareView').then((mod) => ({
    default: mod.CompareView,
  })),
)

export function MixedWorkspace({
  files,
  fileId,
  compareId,
  wide,
}: {
  /** The open tabs. */
  files: Array<WorkspaceFile>
  fileId: string
  compareId: string | null
  wide: boolean
}) {
  const sync = useSelector(editorPrefs, (s) => s.syncScroll)
  const mirrored = useRef(new WeakMap<HTMLElement, number>())
  const storedPanes = useSelector(sessionStore, (s) => s.panes)
  const storedLayout = useSelector(sessionStore, (s) => s.layout)
  const zoomed = useSelector(sessionStore, (s) => !!s.zoomed)
  const { panes, layout } = useMemo(
    () =>
      normalizeWorkspace(
        { panes: storedPanes, layout: storedLayout },
        files.map((f) => f.id),
        fileId,
      ),
    [storedPanes, storedLayout, files, fileId],
  )
  useEffect(() => {
    const { panes: saved, layout: arranged } = sessionStore.state
    // The session moved on after this render, as when the last of several
    // imported files is picked right after it: these panes were worked out
    // from what it held before, and saving them would undo that. The render
    // it set off works from what it holds now.
    if (saved !== storedPanes || arranged !== storedLayout) return
    if (
      JSON.stringify(panes) !== JSON.stringify(saved) ||
      JSON.stringify(layout) !== JSON.stringify(arranged)
    )
      savePanes(panes, undefined, layout)
  }, [panes, layout, storedPanes, storedLayout])
  // A drag that ends anywhere, such as outside the window, is over.
  useEffect(() => {
    document.addEventListener('dragend', endPaneDrag)
    document.addEventListener('drop', endPaneDrag)
    return () => {
      document.removeEventListener('dragend', endPaneDrag)
      document.removeEventListener('drop', endPaneDrag)
    }
  }, [])

  const [widthRef, { width }] = useElementSize<HTMLDivElement>()

  // Phones show one pane, and so does a pane that was maximized.
  const alone = !wide || zoomed || panes.length < 2
  const settings = useSelector(settingsTab, (s) => s)
  const shown = panes.find((p) => p.fileIds.includes(fileId)) ?? panes.at(0)
  const settingsId = !settings.open
    ? null
    : alone
      ? shown?.id
      : settingsPane(settings.paneId, panes, fileId)?.id
  // Two files on screen are compared in one sheet, over the room of both.
  const other = alone ? undefined : panes.find((p) => p.activeId === compareId)
  const joined = !!other && !!shown && other !== shown
  const arranged =
    joined && layout ? coverPane(layout, other.id, shown.id) : layout
  // The comparison has its controls where a clasp would be.
  const seams = paneSeams(arranged).filter(
    (seam) => !joined || (seam.a !== shown.id && seam.b !== shown.id),
  )
  const widths = paneWidths(arranged, width)
  const tight = (seam: PaneSeam) =>
    [seam.a, seam.b].some((id) => isNarrow(widths.get(id) ?? 0))
  const byId = new Map(panes.map((p) => [p.id, p]))
  const pane = (paneId: string) => {
    const group = byId.get(paneId)
    if (!group) return null
    const left = seams.find((s) => s.direction === 'row' && s.b === paneId)
    const right = seams.find((s) => s.direction === 'row' && s.a === paneId)
    const above = seams.find((s) => s.direction === 'column' && s.b === paneId)
    return (
      <FilePane
        files={files}
        pane={group}
        active={group.activeId === fileId}
        compareId={group.activeId === fileId ? compareId : null}
        joined={joined && group === shown}
        wide={wide}
        settings={settingsId === group.id}
        settingsActive={settingsId === group.id && settings.active}
        count={panes.length}
        first={alone || group.id === panes[0].id}
        opens={alone || (!!arranged && edgePane(arranged, 'row') === group.id)}
        zoomed={wide && zoomed && panes.length > 1}
        seams={{
          left: !alone && !!left,
          right: !alone && !!right,
          compact: [left, right].some((s) => s && tight(s)),
        }}
        clasp={!alone && above ? clasp(above) : null}
      />
    )
  }
  /** What joins the two panes of a seam, once neither is being compared. */
  const clasp = (seam: PaneSeam, className?: string) => {
    const [a, b] = [byId.get(seam.a), byId.get(seam.b)]
    if (!a || !b) return null
    return (
      <Clasp
        direction={seam.direction}
        a={a}
        b={b}
        compact={tight(seam)}
        className={className}
      />
    )
  }
  if (alone || !arranged) return shown ? pane(shown.id) : null
  return (
    <div
      ref={widthRef}
      className="h-full min-h-0 w-full"
      onScrollCapture={
        sync
          ? (event) => {
              const source = event.target
              if (
                !(source instanceof HTMLElement) ||
                !source.matches('.cm-scroller')
              )
                return
              const previous = mirrored.current.get(source)
              mirrored.current.delete(source)
              const range = source.scrollHeight - source.clientHeight
              if (previous === source.scrollTop || range <= 0) return
              const fraction = source.scrollTop / range
              for (const target of event.currentTarget.querySelectorAll<HTMLElement>(
                '.cm-scroller',
              )) {
                if (target === source || !target.clientHeight) continue
                target.scrollTop =
                  fraction * (target.scrollHeight - target.clientHeight)
                mirrored.current.set(target, target.scrollTop)
              }
            }
          : undefined
      }
    >
      <Arrangement
        layout={arranged}
        pane={pane}
        clasp={(paneId) => {
          const seam = seams.find(
            (s) => s.direction === 'row' && s.b === paneId,
          )
          return (
            seam &&
            clasp(seam, 'absolute top-1.5 -left-1 z-20 -translate-x-1/2')
          )
        }}
      />
    </div>
  )
}

/**
 * The sheets laid out in their rows and columns. The gap between two is the
 * handle that resizes them; where they meet at the top, a clasp joins them.
 */
function Arrangement({
  layout,
  pane,
  clasp,
}: {
  layout: PaneLayout
  pane: (paneId: string) => React.ReactNode
  /** What joins a pane to the one on its left. */
  clasp: (paneId: string) => React.ReactNode
}) {
  if ('pane' in layout) return pane(layout.pane)
  const row = layout.direction === 'row'
  return (
    <ResizablePanelGroup
      id={layout.id}
      orientation={row ? 'horizontal' : 'vertical'}
      defaultLayout={layout.sizes}
      onLayoutChanged={(sizes) => saveSplitSizes(layout.id, sizes)}
    >
      {layout.children.map((child, index) => (
        <Fragment key={layoutKey(child)}>
          {index > 0 && (
            <ResizableHandle className={cn(gapClass, row && 'mt-10')} />
          )}
          <ResizablePanel
            id={layoutKey(child)}
            minSize="15%"
            // The clasp reaches over the gap, into the sheet before.
            style={{ overflow: 'visible' }}
          >
            <div className="relative h-full">
              <Arrangement layout={child} pane={pane} clasp={clasp} />
              {index > 0 && row ? clasp(layoutPanes(child)[0]) : null}
            </div>
          </ResizablePanel>
        </Fragment>
      ))}
    </ResizablePanelGroup>
  )
}

/** The gap between two sheets: the frame shows through, with a grip on hover. */
const gapClass =
  'w-2 bg-transparent after:rounded-full aria-[orientation=horizontal]:h-2'

/** An image file, read whole only here: the pane above needs just its kind. */
function ImagePane({ fileId, active }: { fileId: string; active: boolean }) {
  const file = useFileContent(fileId)
  if (!file) return null
  return (
    <ImagePreview
      key={file.content}
      file={{ ...file, id: fileId }}
      active={active}
    />
  )
}

function FilePane({
  files,
  pane,
  active,
  compareId,
  joined,
  wide,
  settings,
  settingsActive,
  count,
  first,
  opens,
  zoomed,
  seams,
  clasp,
}: {
  files: Array<WorkspaceFile>
  pane: FilePaneGroup
  active: boolean
  compareId: string | null
  /** The comparison stands in for both files' sheets, names and all. */
  joined: boolean
  wide: boolean
  /** The settings tab sits in this pane. */
  settings: boolean
  /** The settings page shows in place of the pane's file. */
  settingsActive: boolean
  count: number
  /** The first pane in reading order, which holds the sheet's own buttons. */
  first: boolean
  /** The pane at the end of the top row, which opens files beside it. */
  opens: boolean
  /** The pane was maximized over the others. */
  zoomed: boolean
  seams: HeaderSeams
  /** What joins the pane to the one above it. */
  clasp: React.ReactNode
}) {
  const fileId = pane.activeId
  const file = useFileKind(fileId)
  const image = !!file?.image
  const [sizeRef, size] = useElementSize<HTMLElement>()
  const panel = usePanel(file, { width: size.width, wide, count })
  // Every label on screen shows, to compare and zoom them together; other
  // panels follow the focused file.
  const showPanel =
    panel.open && !joined && (panel.zpl || (active && !!file?.hasContent))
  useShowOpenedFile(fileId, settings)
  return (
    <section
      ref={sizeRef}
      aria-label={file?.name}
      className="flex h-full min-w-0 flex-col"
      onPointerDownCapture={() => setActive(fileId)}
      onFocusCapture={() => setActive(fileId)}
    >
      {joined ? null : (
        <AppHeader
          paneId={pane.id}
          fileId={fileId}
          files={wide ? paneFiles(pane, files) : files}
          allFiles={files}
          active={active}
          count={count}
          first={first}
          opens={opens}
          seams={seams}
          narrow={isNarrow(size.width)}
          zoomed={zoomed}
          wide={wide}
          hasPanel={panel.exists}
          settings={settings}
          settingsActive={settingsActive}
        >
          {clasp}
        </AppHeader>
      )}
      <SheetBody
        // The header stops short of these corners, or isn't there.
        left={joined || seams.left}
        right={joined || seams.right || !!clasp}
      >
        {!image && !settingsActive ? <PasteBar fileId={fileId} /> : null}
        <UnderSettings settings={settingsActive}>
          <PaneBody
            fileId={fileId}
            kind={bodyKind(image, panel.language)}
            active={active}
            compareId={compareId}
            wide={wide}
            edge={panel.edge}
            showPanel={showPanel}
          />
        </UnderSettings>
        {wide && !zoomed ? <DropZones paneId={pane.id} /> : null}
      </SheetBody>
    </section>
  )
}

/** A sheet under its header, rounded at the top corners the header leaves bare. */
function SheetBody({
  left,
  right,
  children,
}: {
  left: boolean
  right: boolean
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        'relative flex min-h-0 flex-1 flex-col overflow-hidden border-t bg-background md:rounded-b-xl md:border',
        left && 'md:rounded-tl-xl',
        right && 'md:rounded-tr-xl',
      )}
    >
      {children}
    </div>
  )
}

/** Too narrow for a clasp's labels, once measured. */
const isNarrow = (width: number) => width > 0 && width < CLASP_WIDTH

/**
 * Whether a file of `language` has a panel beside its code: the structure,
 * a flat file's records, a CSV's table, a note's preview or a label's. SQL and plain text
 * have nothing to show beside them, and live Markdown renders in the editor
 * itself.
 */
function hasSidePanel(language: DocLanguage, live: boolean) {
  if (language === 'sql' || language === 'txt') return false
  return !(language === 'md' && live)
}

/** The side panel of a pane's file: whether it has one, and where it goes. */
function usePanel(
  file: ReturnType<typeof useFileKind>,
  { width, wide, count }: { width: number; wide: boolean; count: number },
) {
  const panelOpen = useSelector(sessionStore, (s) => s.panelOpen)
  const live = useSelector(editorPrefs, (s) => s.markdownLive)
  const side = useSelector(editorPrefs, (s) => s.panelSide)
  const language = file?.language ?? 'xml'
  const zpl = language === 'zpl'
  const exists = !file?.image && hasSidePanel(language, live)
  const edge = panelEdge(side, {
    roomy: isRoomy(width, wide, count),
    phone: !wide,
    // Flat records and CSV rows are wide tables.
    wideContent: language === 'flat' || language === 'csv',
    // A label reads first, so stacked it goes over its code.
    above: zpl,
  })
  return { language, zpl, exists, open: panelOpen && exists, edge }
}

/** Opening another file in the pane, from the sidebar or a new tab, shows it over the settings page. */
function useShowOpenedFile(fileId: string, settings: boolean) {
  const shownId = useRef(fileId)
  useEffect(() => {
    if (shownId.current !== fileId && settings) setSettingsActive(false)
    shownId.current = fileId
  }, [fileId, settings])
}

/** Whether the pane has room for its panel beside the code. Until it's measured, a pane alone on a wide screen has. */
function isRoomy(width: number, wide: boolean, count: number) {
  return width ? width >= ROOMY_WIDTH : wide && count === 1
}

/** The settings page over `children`, which stay mounted under it to keep their place. */
function UnderSettings({
  settings,
  children,
}: {
  settings: boolean
  children: React.ReactNode
}) {
  return (
    <>
      {settings ? (
        <div className="min-h-0 flex-1">
          <SettingsPage />
        </div>
      ) : null}
      <div className={cn('min-h-0 flex-1', settings && 'hidden')}>
        {children}
      </div>
    </>
  )
}

function bodyKind(image: boolean, language: DocLanguage) {
  if (image) return 'image'
  if (language === 'zpl' || language === 'md') return language
  return 'code'
}

/** The pane's tabs, in its order. */
function paneFiles(pane: FilePaneGroup, files: Array<WorkspaceFile>) {
  const byId = new Map(files.map((file) => [file.id, file]))
  return pane.fileIds.flatMap((id) => byId.get(id) ?? [])
}

/** The file itself: an image, a label, or code with its panel beside it. */
function PaneBody({
  fileId,
  kind,
  active,
  compareId,
  wide,
  edge,
  showPanel,
}: {
  fileId: string
  kind: 'image' | 'zpl' | 'md' | 'code'
  active: boolean
  compareId: string | null
  wide: boolean
  edge: PaneEdge
  showPanel: boolean
}) {
  if (kind === 'image') return <ImagePane fileId={fileId} active={active} />
  if (kind === 'zpl')
    return (
      <Comparable fileId={fileId} compareId={compareId} wide={wide}>
        <ZplPane fileId={fileId} edge={edge} showPanel={showPanel} />
      </Comparable>
    )
  const markdown = kind === 'md'
  return (
    <PanelSplit
      edge={edge}
      // Markdown gets a live preview, every other type its structure.
      kind={markdown ? 'preview' : 'structure'}
      panelClassName={markdown ? undefined : 'bg-muted/20'}
      panel={
        showPanel &&
        (markdown ? (
          <PanelFrame title={m.md_preview()} edge={edge}>
            <Suspense>
              <MarkdownPreview fileId={fileId} />
            </Suspense>
          </PanelFrame>
        ) : (
          <SidePanel edge={edge} />
        ))
      }
    >
      <Comparable fileId={fileId} compareId={compareId} wide={wide}>
        <CodeEditor fileId={fileId} />
      </Comparable>
    </PanelSplit>
  )
}

/** `children`, hidden but kept while the file is compared with another. */
function Comparable({
  fileId,
  compareId,
  wide,
  children,
}: {
  fileId: string
  compareId: string | null
  wide: boolean
  children: React.ReactNode
}) {
  return (
    <Suspense>
      <div className={compareId ? 'hidden h-full' : 'h-full'}>{children}</div>
      {compareId ? (
        <CompareView fileId={fileId} otherId={compareId} wide={wide} />
      ) : null}
    </Suspense>
  )
}

/** Where the highlight sits for each place a drag can land. */
const ZONE: Record<PaneZone, string> = {
  center: 'inset-1',
  left: 'inset-y-1 left-1 w-[calc(50%-0.25rem)]',
  right: 'inset-y-1 right-1 w-[calc(50%-0.25rem)]',
  top: 'inset-x-1 top-1 h-[calc(50%-0.25rem)]',
  bottom: 'inset-x-1 bottom-1 h-[calc(50%-0.25rem)]',
}

/** Near an edge, a drag docks there; in the middle, it joins the pane. */
function zoneAt(event: React.DragEvent): PaneZone {
  const rect = event.currentTarget.getBoundingClientRect()
  const x = (event.clientX - rect.left) / rect.width
  const y = (event.clientY - rect.top) / rect.height
  const edges = [
    ['left', x],
    ['right', 1 - x],
    ['top', y],
    ['bottom', 1 - y],
  ] as const
  const [edge, distance] = edges.reduce((a, b) => (b[1] < a[1] ? b : a))
  return distance < 0.3 ? edge : 'center'
}

/**
 * Covers a pane while a tab or a pane is dragged, and shows where it would
 * land: the half of the pane on the nearest edge, or the whole pane to join
 * its tabs.
 */
function DropZones({ paneId }: { paneId: string }) {
  const drag = useSelector(paneDrag, (s) => s)
  const [zone, setZone] = useState<PaneZone | null>(null)
  if (!drag) return null
  const lands = (at: PaneZone) =>
    drag.kind === 'tab' ? canDropTab(drag.id, paneId, at) : drag.id !== paneId
  return (
    <div
      className="absolute inset-0 z-30"
      onDragOver={(event) => {
        const at = zoneAt(event)
        if (!lands(at)) return setZone(null)
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        setZone(at)
      }}
      onDragLeave={() => setZone(null)}
      onDrop={(event) => {
        const at = zoneAt(event)
        setZone(null)
        if (!lands(at)) return
        event.preventDefault()
        if (drag.kind === 'tab') dropTab(drag.id, paneId, at)
        else dropPane(drag.id, paneId, at)
      }}
    >
      {zone && (
        <div
          className={cn(
            'pointer-events-none absolute rounded-md border border-ring bg-ring/15',
            ZONE[zone],
          )}
        />
      )}
    </div>
  )
}
