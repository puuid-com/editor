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
  IconChevronDown,
  IconFileDots,
  IconFolderOpen,
  IconFolderRoot,
} from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import { useEffect, useRef } from 'react'

import { CommandMenuButton } from './CommandMenuButton'
import { openFolder } from './disk-workspace'
import { TypeDot, typeChipClass } from './FileBar'
import { FILE_TYPES } from './file-type'
import { fileLook } from './file-look'
import { FileIcon } from './FileIcon'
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
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { SidebarTrigger } from '#/components/ui/sidebar'
import { useCanOpenFolders } from '#/hooks/use-can-open-folders'
import { typedName } from '#/lib/document'
import { shortcutLabel, shortcuts } from '#/lib/shortcuts'
import { createFile, saveContent } from '#/lib/store/files'
import { activeProfileId } from '#/lib/store/profiles'
import { setActive } from '#/lib/store/session'
import { m } from '#/paraglide/messages'

// Fixed-width records come from other systems rather than being typed, and
// read as such whatever the type, so they aren't offered.
const DRAFT_TYPES = FILE_TYPES.filter((type) => type.value !== 'flat')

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
 * What shows when no tab is open: an untitled file, laid out like any other,
 * ready for typing or pasting. The first edit makes it a file.
 */
export function DraftPane({ onOpenFromDisk }: { onOpenFromDisk: () => void }) {
  const language = useSelector(draftStore, (s) => s.language)
  const canOpenFolders = useCanOpenFolders()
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
      <header className="flex h-12 shrink-0 items-center gap-0.5 bg-chrome pr-1 shadow-[inset_0_-1px_0_var(--border)] md:h-9">
        <SidebarTrigger className="shrink-0 text-muted-foreground max-md:size-11 md:hidden" />
        <span className="flex h-full max-w-60 min-w-0 items-center gap-2 border-r bg-background pr-4 pl-3 text-[13px] shadow-[inset_0_2px_0_var(--brand)] max-md:border-l max-md:pl-2 [&_svg]:size-4 [&_svg]:shrink-0">
          <FileIcon file={{ name, empty: !language }} />
          <span className="truncate">{name}</span>
        </span>
        <span className="flex-1" />
        <CommandMenuButton />
      </header>
      <div className="flex h-10 shrink-0 items-center gap-1 border-b bg-background px-2 max-md:h-12">
        <DraftType />
        <span className="flex-1" />
        <Button
          variant="ghost"
          size="sm"
          className={OPEN}
          onClick={onOpenFromDisk}
        >
          <IconFolderOpen />
          <span className="max-md:sr-only">{m.file_open_disk()}</span>
        </Button>
        {canOpenFolders && (
          <Button
            variant="ghost"
            size="sm"
            className={OPEN}
            onClick={() => void openFolder()}
          >
            <IconFolderRoot />
            <span className="max-md:sr-only">{m.folder_open_menu()}</span>
          </Button>
        )}
      </div>
      <div ref={parentRef} className="min-h-0 flex-1 overflow-hidden" />
    </section>
  )
}

const OPEN =
  'h-7 gap-1.5 px-2 text-[12.5px] font-normal text-foreground/80 hover:text-foreground max-md:h-10 max-md:min-w-10 [&_svg]:text-muted-foreground'

/**
 * The type the file will get, where any file shows its own: picked from what
 * is typed or pasted, or chosen here.
 */
function DraftType() {
  const language = useSelector(draftStore, (s) => s.language)
  const current = DRAFT_TYPES.find((type) => type.value === language)
  const tone = language ? fileLook(typedName('', language)).tone : undefined
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          aria-label={m.draft_type()}
          style={
            tone
              ? ({ '--tone': `var(--hl-${tone})` } as React.CSSProperties)
              : undefined
          }
          className={typeChipClass}
        >
          <TypeDot />
          {current ? current.label() : m.draft_type_auto()}
          <IconChevronDown className="size-3 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-52"
        // Back to typing once the type is set.
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          draftView?.focus()
        }}
      >
        <DropdownMenuLabel className="text-muted-foreground">
          {m.draft_type()}
        </DropdownMenuLabel>
        <DropdownMenuCheckboxItem
          checked={!language}
          onCheckedChange={() => setDraftLanguage(null)}
        >
          <IconFileDots />
          {m.draft_type_auto()}
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        {DRAFT_TYPES.map((type) => (
          <DropdownMenuCheckboxItem
            key={type.value}
            checked={type.value === language}
            onCheckedChange={() => setDraftLanguage(type.value)}
          >
            <FileIcon
              file={{ name: typedName('', type.value), empty: false }}
            />
            {type.label()}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
