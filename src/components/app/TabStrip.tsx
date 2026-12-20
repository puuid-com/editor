import { IconChevronDown, IconPlus, IconSettings } from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import { useEffect, useRef, useState } from 'react'

import { FileIcon } from './FileIcon'
import { moveTab } from './panes'
import { TAB_DRAG, endPaneDrag, startPaneDrag } from './pane-drag'
import { newFile } from './files'
import { TabCard } from './TabCard'
import { TabClose, TabCloseButton, tabButtonClass } from './TabClose'
import { TabList } from './TabList'
import { ToolbarButton } from './ToolbarButton'
import { askRename, closeTab, setCard, uiStore } from './ui-store'
import { closeSettings, setSettingsActive } from './settings-tab'
import { UnsavedMark } from './UnsavedMark'
import { focusFileView } from '#/components/editor/editor-store'
import { hlStyle } from '#/components/highlights/hl-style'
import { Tabs, TabsList, TabsTrigger } from '#/components/ui/tabs'
import { useProfiles } from '#/hooks/use-profiles'
import { useScrollEdges } from '#/hooks/use-scroll-edges'
import { shortcuts } from '#/lib/shortcuts'
import { profileCss, resolveProfile } from '#/lib/store/profiles'
import { setActive } from '#/lib/store/session'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { TabFile } from './files'
import type { TabPane } from './TabCard'

// Tabs fit their name, within bounds, however many are open. Each is a flat
// pill on the pane's header; the active one is filled, fainter in a pane that
// doesn't have the focus. When they don't fit, the strip scrolls, fades at
// the edge that has more, and the full list sits behind a menu at its end.

function carriesTab(event: React.DragEvent) {
  return event.dataTransfer.types.includes(TAB_DRAG)
}

/** The settings tab's value among the file ids. */
const SETTINGS = 'settings'

/** A tab's pill: filled when picked, fainter in a pane without the focus. */
function tabClass(active: boolean, focused: boolean, outline: boolean) {
  return cn(
    'group/tab relative flex h-9 max-w-56 min-w-0 shrink-0 items-center rounded-md pr-1 md:h-7',
    // Keyboard focus outlines the whole tab, not the name.
    outline &&
      'has-[[role=tab]:focus-visible]:outline-2 has-[[role=tab]:focus-visible]:-outline-offset-2 has-[[role=tab]:focus-visible]:outline-ring',
    active && focused ? 'bg-muted' : 'hover:bg-muted/70',
  )
}

const triggerClass =
  'h-full! min-w-0 flex-1 justify-start gap-1.5 pr-1 pl-2 font-normal after:hidden focus-visible:border-transparent focus-visible:ring-0 focus-visible:outline-none data-active:font-medium'

/** Fades the strip's edges that hide more tabs. */
function edgeMask(start: boolean, end: boolean) {
  if (!start && !end) return undefined
  const mask = `linear-gradient(to right, ${start ? 'transparent' : '#000'}, #000 2rem, #000 calc(100% - 2rem), ${end ? 'transparent' : '#000'})`
  return { maskImage: mask, WebkitMaskImage: mask }
}

export function TabStrip({
  files,
  activeId,
  pane,
  focused = true,
  settings = false,
  settingsActive = false,
  narrow = false,
}: {
  files: Array<TabFile>
  activeId: string | null
  pane: TabPane
  /** There is room for the tabs only. */
  narrow?: boolean
  focused?: boolean
  /** The settings tab sits at the end of this strip. */
  settings?: boolean
  /** The settings tab is picked rather than `activeId`. */
  settingsActive?: boolean
}) {
  const [overId, setOverId] = useState<string | null>(null)
  // Focus that came from a press. Chrome can count it as keyboard focus
  // after typing, so the focus outline waits for a key in the strip.
  const [pressed, setPressed] = useState(false)
  const stripRef = useRef<HTMLDivElement>(null)
  const edges = useScrollEdges(stripRef)
  const listOpen = useSelector(uiStore, (s) => s.tabListOpen) && focused
  const overflowing = edges.start || edges.end
  const picked = settingsActive ? SETTINGS : activeId
  // Whether the press that becomes a click landed on the tab already picked.
  const wasPicked = useRef(false)
  const pick = (id: string) => {
    if (settings) setSettingsActive(false)
    setActive(id)
  }

  // Bring the active tab into view, with a sliver of its neighbours.
  useEffect(() => {
    const strip = stripRef.current
    if (!strip || !picked) return
    const reveal = () => {
      const tab = [
        ...strip.querySelectorAll<HTMLElement>('[data-tab-id]'),
      ].find((el) => el.dataset.tabId === picked)
      if (!tab) return
      const peek = 32
      const left = tab.offsetLeft - peek
      const right = tab.offsetLeft + tab.offsetWidth + peek - strip.clientWidth
      if (strip.scrollLeft > left) strip.scrollLeft = left
      else if (strip.scrollLeft < right) strip.scrollLeft = right
    }
    // Runs at once, then again as the strip gets more or less room.
    const observer = new ResizeObserver(reveal)
    observer.observe(strip)
    return () => observer.disconnect()
  }, [picked, files.length, settings])

  return (
    <div
      className="flex h-full min-w-0 flex-1 items-stretch"
      onDragOver={(e) => {
        if (carriesTab(e)) e.preventDefault()
      }}
      onDrop={(e) => {
        const id = e.dataTransfer.getData(TAB_DRAG)
        if (!id) return
        e.preventDefault()
        e.stopPropagation()
        moveTab(id, pane.id)
        setOverId(null)
      }}
    >
      <Tabs
        value={picked ?? ''}
        onValueChange={(value) => {
          if (value === SETTINGS) return setSettingsActive(true)
          pick(value)
        }}
        className="min-w-0 flex-initial gap-0"
      >
        <TabsList
          ref={stripRef}
          variant="line"
          aria-label={m.tabs_label()}
          style={edgeMask(edges.start, edges.end)}
          onPointerDown={() => setPressed(true)}
          onKeyDown={() => setPressed(false)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setPressed(false)
          }}
          className="relative h-full! w-full items-center justify-start gap-0.5 overflow-x-auto p-0 [scrollbar-width:none]"
        >
          {files.map((file) => (
            <TabCard key={file.id} file={file} files={files} pane={pane}>
              <div
                draggable
                data-tab-id={file.id}
                onContextMenu={(e) => {
                  e.preventDefault()
                  pick(file.id)
                  setCard(file.id)
                }}
                onDragStart={(e) =>
                  startPaneDrag(e, { kind: 'tab', id: file.id })
                }
                onDragOver={(e) => {
                  if (!carriesTab(e)) return
                  e.preventDefault()
                  setOverId(file.id)
                }}
                onDragLeave={() => setOverId(null)}
                onDrop={(e) => {
                  if (!carriesTab(e)) return
                  e.preventDefault()
                  e.stopPropagation()
                  const id = e.dataTransfer.getData(TAB_DRAG)
                  if (id) moveTab(id, pane.id, file.id)
                  setOverId(null)
                }}
                onDragEnd={() => {
                  setOverId(null)
                  endPaneDrag()
                }}
                data-active={file.id === picked || undefined}
                className={cn(
                  tabClass(file.id === picked, focused, !pressed),
                  overId === file.id && 'shadow-[inset_2px_0_0_var(--ring)]',
                )}
              >
                <TabsTrigger
                  value={file.id}
                  onPointerDown={() => {
                    wasPicked.current = file.id === picked
                  }}
                  onKeyDown={() => {
                    wasPicked.current = false
                  }}
                  // A click on the name of the file on screen opens its
                  // card. One on another tab shows that file, and hands
                  // focus to its editor, so later keys don't land here.
                  onClick={() => {
                    if (wasPicked.current) toggleCard(file.id)
                    else focusFileView(file.id)
                  }}
                  onDoubleClick={() => {
                    setCard(null)
                    askRename(file.id)
                  }}
                  onAuxClick={(e) => {
                    if (e.button === 1) closeTab(file.id)
                  }}
                  className={triggerClass}
                >
                  <FileIcon file={file} />
                  <TabProfile file={file} />
                  <span className="truncate">{file.name}</span>
                  <UnsavedMark fileId={file.id} srOnly />
                </TabsTrigger>
                {file.id === picked && (
                  <button
                    type="button"
                    aria-label={m.card_label({ name: file.name })}
                    aria-haspopup="dialog"
                    onClick={() => toggleCard(file.id)}
                    className={tabButtonClass}
                  >
                    <IconChevronDown className="size-3" />
                  </button>
                )}
                <TabClose file={file} active={file.id === picked} />
              </div>
            </TabCard>
          ))}
          {settings && (
            <div
              data-tab-id={SETTINGS}
              data-active={settingsActive || undefined}
              className={tabClass(settingsActive, focused, !pressed)}
            >
              <TabsTrigger value={SETTINGS} className={triggerClass}>
                <IconSettings className="size-3.5 text-muted-foreground" />
                <span className="truncate">{m.editor_settings()}</span>
              </TabsTrigger>
              <TabCloseButton
                label={m.settings_close()}
                onClick={closeSettings}
                hidden={!settingsActive}
              />
            </div>
          )}
        </TabsList>
      </Tabs>
      <div className="flex shrink-0 items-center gap-0.5 pl-0.5">
        {!narrow && (
          <ToolbarButton
            label={m.file_new()}
            shortcut={shortcuts.newFile}
            size="icon-sm"
            onClick={newFile}
          >
            <IconPlus />
          </ToolbarButton>
        )}
        {((overflowing && files.length > 1) || listOpen) && (
          <TabList files={files} activeId={activeId} open={listOpen} />
        )}
      </div>
    </div>
  )
}

function toggleCard(id: string) {
  setCard(uiStore.state.cardId === id ? null : id)
}

/** A dot in the colour of the file's profile, once there is more than one. */
function TabProfile({ file }: { file: TabFile }) {
  const profiles = useProfiles()
  const profile = resolveProfile(profiles, file.profileId)
  if (!profile || file.empty || profiles.length < 2) return null
  return (
    <span
      role="img"
      aria-label={m.profile_label({ name: profile.name })}
      style={hlStyle(profileCss(profile))}
      className="size-1.5 shrink-0 rounded-full bg-(--hl)"
    />
  )
}
