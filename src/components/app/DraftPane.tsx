import { defaultKeymap } from '@codemirror/commands'
import { Compartment, EditorState } from '@codemirror/state'
import {
  EditorView,
  drawSelection,
  highlightActiveLine,
  keymap,
  placeholder,
} from '@codemirror/view'
import {
  IconCommand,
  IconFolderOpen,
  IconFolderRoot,
} from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import { useEffect, useRef } from 'react'

import { CommandMenuButton } from './CommandMenuButton'
import { openFolder } from './disk-workspace'
import { FILE_TYPES } from './file-type'
import { fileLook } from './file-look'
import { FileIcon } from './FileIcon'
import { showFile } from './files'
import { notify } from './notice-store'
import { ShortcutKeys } from './ShortcutKeys'
import { setPalette } from './ui-store'
import {
  draftName,
  draftStore,
  holdDraftEdits,
  setDraftLanguage,
} from '#/components/editor/draft'
import { focusFileView } from '#/components/editor/editor-store'
import { editorGutters } from '#/components/editor/extensions'
import { structureGutters } from '#/components/editor/language'
import { editorText } from '#/components/editor/text'
import { editorTheme } from '#/components/editor/theme'
import { Button } from '#/components/ui/button'
import { SidebarTrigger } from '#/components/ui/sidebar'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '#/components/ui/tooltip'
import { useCanOpenFolders } from '#/hooks/use-can-open-folders'
import { useWorkspaceFiles } from '#/hooks/use-files'
import { typedName } from '#/lib/document'
import { shortcutLabel, shortcuts } from '#/lib/shortcuts'
import { createFile, saveContent } from '#/lib/store/files'
import { activeProfileId } from '#/lib/store/profiles'
import { setActive } from '#/lib/store/session'
import { m } from '#/paraglide/messages'
import type { DocLanguage } from '#/lib/document'

// Fixed-width records come from other systems rather than being typed, and
// read as such whatever the type, so they have no button.
const DRAFT_TYPES = FILE_TYPES.filter((type) => type.value !== 'flat')
const AUTO = 'auto'

let draftView: EditorView | null = null
const gutterCompartment = new Compartment()

function placeholderContent() {
  const hint = document.createElement('span')
  hint.className = 'opacity-60'
  hint.textContent = m.draft_hint({
    shortcut: shortcutLabel(shortcuts.palette),
  })
  const content = document.createElement('span')
  content.textContent = m.draft_placeholder()
  content.appendChild(document.createElement('br'))
  content.appendChild(hint)
  return content
}

/** Stops the browser's own save while nothing is there to save. */
const nothingToSave = () => true

/**
 * The start page, when no tab is open: an untitled buffer ready for typing
 * or pasting, the type it will get, the ways to open files instead, and the
 * files kept here. The first edit makes the buffer a file.
 */
export function DraftPane({ onOpenFromDisk }: { onOpenFromDisk: () => void }) {
  const language = useSelector(draftStore, (s) => s.language)
  const parentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let fileId: string | null = null
    const view = new EditorView({
      parent: parentRef.current!,
      state: EditorState.create({
        extensions: [
          editorGutters(),
          gutterCompartment.of(structureGutters(draftStore.state.language)),
          drawSelection(),
          highlightActiveLine(),
          placeholder(placeholderContent()),
          editorTheme(),
          EditorView.lineWrapping,
          keymap.of([
            { key: shortcuts.save.key, run: nothingToSave },
            { key: shortcuts.saveAs.key, run: nothingToSave },
            ...defaultKeymap,
          ]),
          // Dropped files open in tabs of their own, not as text in here.
          EditorView.domEventHandlers({
            drop: (event) => !!event.dataTransfer?.types.includes('Files'),
          }),
          EditorView.updateListener.of((update) => {
            if (!update.docChanged) return
            const content = editorText(update.view)
            if (fileId) {
              saveContent({ id: fileId, content })
              holdDraftEdits(fileId, update)
              return
            }
            const name = draftName(draftStore.state.language)
            fileId = createFile(name, content, activeProfileId()).id
            holdDraftEdits(fileId, update)
            setActive(fileId)
            focusFileView(fileId)
          }),
        ],
      }),
    })
    draftView = view
    view.focus()
    return () => {
      draftView = null
      view.destroy()
      setDraftLanguage(null)
    }
  }, [])

  // Matches the gutters the file will get once the first edit makes it one.
  useEffect(() => {
    draftView?.dispatch({
      effects: gutterCompartment.reconfigure(structureGutters(language)),
    })
  }, [language])

  const name = draftName(language)
  return (
    <section
      aria-label={name}
      className="flex h-full min-w-0 flex-col overflow-hidden bg-background"
    >
      <header className="flex h-12 shrink-0 items-center gap-0.5 bg-chrome px-1.5 shadow-[inset_0_-1px_0_var(--border)] md:h-9">
        <SidebarTrigger className="shrink-0 text-muted-foreground max-md:size-11 md:hidden" />
        <span className="truncate px-2 text-[13px] text-muted-foreground">
          {name}
        </span>
        <span className="flex-1" />
        <CommandMenuButton />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pt-10 pb-12 md:px-8 md:pt-[12vh]">
          <div className="grid gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-balance md:text-[28px]">
              {m.start_title()}
            </h1>
            <p className="max-w-xl text-sm text-pretty text-muted-foreground">
              {m.start_subtitle()}
            </p>
          </div>
          <div className="grid gap-3">
            <div className="overflow-hidden rounded-xl border bg-background shadow-[0_1px_2px_oklch(0_0_0/5%)] focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15">
              <div
                ref={parentRef}
                className="h-56 overflow-hidden md:h-64 [&_.cm-content]:py-4"
              />
            </div>
            <DraftTypes />
          </div>
          <div className="flex flex-wrap gap-2">
            <OpenButtons onOpenFromDisk={onOpenFromDisk} />
          </div>
          <YourFiles />
        </div>
      </div>
    </section>
  )
}

/** The type the draft's file will get: picked from its content, or chosen. */
function DraftTypes() {
  const language = useSelector(draftStore, (s) => s.language)
  return (
    <ToggleGroup
      type="single"
      spacing={1.5}
      aria-label={m.draft_type()}
      value={language ?? AUTO}
      onValueChange={(value) => {
        if (!value) return
        setDraftLanguage(value === AUTO ? null : (value as DocLanguage))
        draftView?.focus()
      }}
      className="flex-wrap"
    >
      <ToggleGroupItem value={AUTO} className={CHIP}>
        {/* On the label, so the tooltip's state doesn't replace the item's. */}
        <Tooltip>
          <TooltipTrigger asChild>
            <span>{m.draft_type_auto()}</span>
          </TooltipTrigger>
          <TooltipContent>{m.draft_type_auto_hint()}</TooltipContent>
        </Tooltip>
      </ToggleGroupItem>
      {DRAFT_TYPES.map((type) => (
        <ToggleGroupItem
          key={type.value}
          value={type.value}
          aria-label={type.label()}
          className={CHIP}
        >
          <span
            aria-hidden
            className="size-1.5 rounded-full bg-(--tone)"
            style={toneStyle(type.value)}
          />
          {type.label()}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

/** A type's colour, the one its files' icons have. */
function toneStyle(language: DocLanguage) {
  const tone = fileLook(typedName('', language)).tone
  return {
    '--tone': tone ? `var(--hl-${tone})` : 'var(--muted-foreground)',
  } as React.CSSProperties
}

const CHIP =
  'h-7 gap-1.5 rounded-full! border px-3! text-[12.5px] font-normal text-muted-foreground hover:bg-muted hover:text-foreground data-[state=on]:border-foreground data-[state=on]:bg-foreground data-[state=on]:text-background max-md:h-10'

/** Opening files and folders from the device, and everything else. */
function OpenButtons({ onOpenFromDisk }: { onOpenFromDisk: () => void }) {
  const canOpenFolders = useCanOpenFolders()
  return (
    <>
      <Button variant="outline" className={OPEN} onClick={onOpenFromDisk}>
        <IconFolderOpen />
        {m.file_open_disk()}
      </Button>
      {canOpenFolders && (
        <Button
          variant="outline"
          className={OPEN}
          onClick={() => void openFolder()}
        >
          <IconFolderRoot />
          {m.folder_open_menu()}
        </Button>
      )}
      <Button
        variant="ghost"
        className={OPEN}
        onClick={() => setPalette('commands')}
      >
        <IconCommand />
        {m.start_commands()}
        <ShortcutKeys shortcut={shortcuts.palette} />
      </Button>
    </>
  )
}

const OPEN = 'h-9 gap-2 px-3 text-[13px] font-normal max-md:h-11'

/** How many of the files kept here the start page lists. */
const SHOWN_FILES = 8

/** The files kept in this browser without a tab, newest first, to reopen. */
function YourFiles() {
  const files = useWorkspaceFiles()
    .filter((file) => file.closed && !file.location)
    .sort((a, b) => b.order - a.order)
    .slice(0, SHOWN_FILES)
  if (!files.length) return null
  return (
    <section aria-labelledby="your-files" className="grid gap-2 pt-2">
      <h2
        id="your-files"
        className="text-xs font-medium tracking-wide text-muted-foreground uppercase"
      >
        {m.start_files()}
      </h2>
      <ul className="grid gap-1 sm:grid-cols-2">
        {files.map((file) => (
          <li key={file.id}>
            <Button
              variant="ghost"
              className="h-9 w-full justify-start gap-2 px-2.5 text-[13px] font-normal max-md:h-11"
              onClick={() =>
                void showFile(file.id).catch(() =>
                  notify.error(m.explorer_failed()),
                )
              }
            >
              <FileIcon file={file} />
              <span className="truncate">{file.name}</span>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
