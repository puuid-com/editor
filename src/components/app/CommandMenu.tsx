import { exportMarkdownPdf } from '#/components/markdown/pdf/export-store'
import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconArrowsMaximize,
  IconArrowsMinimize,
  IconCheck,
  IconColumnsOff,
  IconCopy,
  IconCopyPlus,
  IconDatabaseExport,
  IconDatabaseImport,
  IconDeviceDesktopDown,
  IconDeviceFloppy,
  IconDownload,
  IconEyeEdit,
  IconFileExport,
  IconFilePlus,
  IconFileSettings,
  IconFold,
  IconFoldDown,
  IconFolderOpen,
  IconFolderRoot,
  IconGitCompare,
  IconHighlight,
  IconHistory,
  IconLayoutSidebar,
  IconLayoutSidebarRight,
  IconListSearch,
  IconMarkdown,
  IconMoon,
  IconPencil,
  IconPlus,
  IconReplace,
  IconSettings,
  IconShare2,
  IconStack2,
  IconTagMinus,
  IconTagPlus,
  IconTextSize,
  IconTextWrap,
  IconTransform,
  IconTrash,
  IconTxt,
  IconTypography,
  IconVariable,
  IconWand,
} from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { downloadBackup, pickBackup } from './backup'
import { FILE_TYPES, canReadAs, setFileType, useFileType } from './file-type'
import { closestCommand, scoreCommand } from './command-search'
import { convertActive } from './convert'
import { fields, readArgument, xmlCommands } from './xml-commands'
import type { XmlPrompt } from './xml-commands'
import { docLanguage } from '#/components/editor/language'
import { foldFile } from '#/components/editor/fold-all'
import { runXml, tagCases } from '#/components/editor/xml-commands'
import { searchCommands } from './search-commands'
import { openHistory } from './history-panel'
import { openSearch } from './search-store'
import { FileIcon } from './FileIcon'
import {
  newFile,
  newJsonFile,
  newMarkdownFile,
  newTextFile,
  newZplFile,
} from './files'
import { openFolder } from './disk-workspace'
import { readLastCommand, saveLastCommand } from './last-command'
import { readLastPrefix, saveLastPrefix } from './last-prefix'
import { openSettings, settingsTab } from './settings-tab'
import {
  askDeleteProfile,
  askRename,
  setArchiveOpen,
  endCompare,
  openCompare,
  setPalette,
  setProfileDialog,
  setShareOpen,
  uiStore,
} from './ui-store'
import {
  activeTagPrefixes,
  applyDefaultsActive,
  copyFile,
  downloadFile,
  editSelectedPrefixes,
  formatActive,
  highlightAtCursor,
  historyDepth,
  redoActive,
  removePrefixActive,
  resolveVarsActive,
  undoActive,
} from '#/components/editor/actions'
import {
  applyTransform,
  exampleText,
  transformGroups,
} from '#/components/editor/transforms'
import { saveAs } from '#/components/editor/disk'
import { editorStore, getFileView } from '#/components/editor/editor-store'
import {
  switchProfile,
  switchToNextProfile,
} from '#/components/profiles/actions'
import { ProfileTag } from '#/components/profiles/ProfileTag'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '#/components/ui/command'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import { Kbd } from '#/components/ui/kbd'
import { useCanOpenFolders } from '#/hooks/use-can-open-folders'
import { useCanWriteDisk } from '#/hooks/use-can-write-disk'
import { useDesktop } from '#/hooks/use-desktop'
import type { WorkspaceFile } from '#/hooks/use-files'
import { useActiveProfile, useProfiles } from '#/hooks/use-profiles'
import { desktopShortcuts, profileShortcuts, shortcuts } from '#/lib/shortcuts'
import { ShortcutKeys } from './ShortcutKeys'
import { sessionStore, setActive } from '#/lib/store/session'
import { joinPanes, setZoomed } from './panes'
import { toggleTheme } from '#/lib/theme'
import { installApp, installStore } from '#/lib/install'
import { setCodeFont, setCodeSize } from '#/components/editor/code-font'
import {
  editorPrefs,
  toggleMarkdownLive,
  toggleSidebarSide,
  toggleWordWrap,
} from '#/components/editor/word-wrap'
import { codeFonts, codeSizes } from '#/lib/code-font'
import { m } from '#/paraglide/messages'
import { readPrefix } from '#/lib/xml/prefixes'
import { convertTargets } from '#/lib/convert/convert'
import { canFormat, hasVariables, isPlain, typedName } from '#/lib/document'
import type { DocLanguage } from '#/lib/document'
import type { EditorView } from '@codemirror/view'

/**
 * Centered palette of files and actions, opened with ⌘K or the logo. The file
 * bar opens it on the file's actions alone.
 */
export function CommandMenu({
  files,
  activeId,
  onOpenFromDisk,
}: {
  /** The open tabs. */
  files: Array<WorkspaceFile>
  activeId: string | null
  onOpenFromDisk: () => void
}) {
  const palette = useSelector(uiStore, (s) => s.palette)
  const open = palette !== null
  const actionsOnly = palette === 'actions'
  // The search and editor panels take focus once Radix releases it.
  const afterClose = useRef<(() => void) | null>(null)
  const closeAndFocus = (action: () => void) => {
    afterClose.current = action
    setPalette(null)
  }
  const returnFocus = useRef<HTMLElement | null>(null)

  // Runs before Radix moves focus into the dialog, so ⌘K then Escape lands
  // back in the editor instead of on the page.
  useLayoutEffect(() => {
    if (!open) return
    const el = document.activeElement
    returnFocus.current =
      el instanceof HTMLElement && el !== document.body ? el : null
  }, [open])

  return (
    <Dialog open={open} onOpenChange={(shown) => !shown && setPalette(null)}>
      <DialogContent
        showCloseButton={false}
        className="top-[12vh] translate-y-0 overflow-hidden rounded-xl p-0 sm:max-w-2xl"
        onCloseAutoFocus={(e) => {
          if (afterClose.current) {
            e.preventDefault()
            const action = afterClose.current
            afterClose.current = null
            action()
            return
          }
          if (!returnFocus.current?.isConnected) return
          e.preventDefault()
          returnFocus.current.focus()
        }}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>
            {actionsOnly ? m.palette_actions_title() : m.palette_title()}
          </DialogTitle>
          <DialogDescription>
            {actionsOnly ? m.actions_hint() : m.palette_description()}
          </DialogDescription>
        </DialogHeader>
        {open && (
          <FileCommands
            actionsOnly={actionsOnly}
            closeAndFocus={closeAndFocus}
            files={files}
            activeId={activeId}
            onOpenFromDisk={onOpenFromDisk}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

// Mounted only while the dialog is open, so the search resets each time.
function FileCommands({
  actionsOnly,
  files,
  activeId,
  onOpenFromDisk,
  closeAndFocus,
}: {
  /** Leaves out what isn't about the active file. */
  actionsOnly: boolean
  closeAndFocus: (action: () => void) => void
  files: Array<WorkspaceFile>
  activeId: string | null
  onOpenFromDisk: () => void
}) {
  const [search, setSearch] = useState('')
  // "Compare with…" and "Change type" open a second page of choices.
  const [page, setPage] = useState<Page>('root')
  const input = inputCommand(page)
  const comparing = useSelector(uiStore, (s) => s.compare !== null)
  const activeFile = files.find((f) => f.id === activeId)
  // Opens on the command run last, so repeating it is just ↵.
  const [value, setValue] = useState(readLastCommand)
  const view = useShownEditor(activeId)
  const root = useRef<HTMLDivElement>(null)

  // cmdk selects nothing when the remembered command isn't listed right now
  // (no file open, a closed tab), so fall back to the first item.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const el = root.current
      if (!el || el.querySelector('[cmdk-item][aria-selected="true"]')) return
      const first = el.querySelector('[cmdk-item]:not([data-disabled="true"])')
      setValue(first?.getAttribute('data-value') ?? '')
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  // Once cmdk has listed the matches and selected the first one.
  useEffect(() => {
    if (!search) return
    const frame = requestAnimationFrame(() => {
      const closest = root.current && closestCommand(root.current, search)
      if (!closest) return
      setValue(closest.value)
      closest.el.scrollIntoView({ block: 'nearest' })
    })
    return () => cancelAnimationFrame(frame)
  }, [search])

  const run: Run = (fn, focus) => {
    if (page === 'root') saveLastCommand(value)
    if (focus === 'editor') return closeAndFocus(fn)
    setPalette(null)
    requestAnimationFrame(fn)
  }

  const runInEditor: RunInEditor = (command) =>
    run(() => {
      if (!view || shownEditor(sessionStore.state.activeId) !== view) return
      view.focus()
      command(view)
    }, 'editor')

  const openPage = (next: Page, initial = '') => {
    setPage(next)
    setSearch(initial)
    if (!initial) return
    // Selected, so ↵ runs it again and typing replaces it.
    requestAnimationFrame(() =>
      root.current?.querySelector<HTMLInputElement>('[cmdk-input]')?.select(),
    )
  }

  return (
    <Command
      ref={root}
      filter={scoreCommand}
      shouldFilter={!input}
      value={input ?? value}
      onValueChange={setValue}
      onKeyDown={(e) => {
        // Backspace in the empty search goes back, as in the cmdk docs.
        if (page !== 'root' && e.key === 'Backspace' && !search) {
          e.preventDefault()
          const previous = backPage(page)
          openPage(previous.page, previous.search)
        }
      }}
    >
      <CommandInput
        placeholder={searchPlaceholder(page, actionsOnly)}
        value={search}
        onValueChange={setSearch}
      />
      <CommandList className="h-[min(26rem,60vh)] max-h-none">
        <CommandPrompt
          page={page}
          actionsOnly={actionsOnly}
          search={search}
          openPage={openPage}
          runInEditor={runInEditor}
        />
        {page === 'compare' && activeFile && (
          <CommandGroup
            heading={m.compare_with_heading({ name: activeFile.name })}
          >
            {files
              .filter((file) => file.id !== activeFile.id)
              .map((file) => (
                <CommandItem
                  key={file.id}
                  value={`${file.name} ${file.id}`}
                  onSelect={() =>
                    run(() => openCompare(activeFile.id, file.id))
                  }
                >
                  <IconGitCompare />
                  <span className="truncate font-mono">{file.name}</span>
                </CommandItem>
              ))}
          </CommandGroup>
        )}
        {page === 'type' && activeFile && (
          <TypeCommands
            file={activeFile}
            onSelect={(language) =>
              run(() => void setFileType(activeFile.id, language))
            }
          />
        )}
        {page === 'prefix' && activeFile && (
          <PrefixCommands
            name={activeFile.name}
            onSelect={(prefix) => {
              saveLastPrefix(`${prefix}:`)
              run(() => removePrefixActive(prefix))
            }}
          />
        )}
        {page === 'root' && (
          <RootCommands
            actionsOnly={actionsOnly}
            files={files}
            activeId={activeId}
            view={view}
            comparing={comparing}
            run={run}
            runInEditor={runInEditor}
            onCompare={() => {
              saveLastCommand(value)
              openPage('compare')
            }}
            onChangeType={() => {
              saveLastCommand(value)
              openPage('type')
            }}
            onXml={(command) => {
              saveLastCommand(value)
              openPage({ command, args: [] })
            }}
            onPrefix={(next) => {
              saveLastCommand(value)
              openPage(next, next === 'prefix' ? readLastPrefix() : '')
            }}
            onOpenFromDisk={onOpenFromDisk}
          />
        )}
      </CommandList>
      <div className="flex items-center gap-4 border-t px-3 py-2 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd>
          {m.palette_hint_navigate()}
        </span>
        <span className="flex items-center gap-1.5">
          <Kbd>↵</Kbd>
          {m.palette_hint_select()}
        </span>
        <span className="ml-auto flex items-center gap-1.5">
          <Kbd>Esc</Kbd>
          {m.palette_hint_close()}
        </span>
      </div>
    </Command>
  )
}

type PrefixPage = 'prefix' | 'addPrefix'
type Page = 'root' | 'compare' | 'type' | PrefixPage | XmlPrompt
type RunInEditor = (command: (view: EditorView) => void) => void

const shownEditor = (id: string | null) => (id ? getFileView(id) : undefined)

/** The editor showing the active file, unless a comparison or settings do. */
function useShownEditor(activeId: string | null) {
  const comparing = useSelector(uiStore, (s) => s.compare !== null)
  const settings = useSelector(settingsTab, (s) => s.active)
  return comparing || settings ? undefined : shownEditor(activeId)
}

/** While entering a free-form argument there is just one action to confirm. */
function inputCommand(page: Page) {
  if (page === 'addPrefix') return 'addPrefix'
  if (typeof page === 'object' && page.command.action !== 'case')
    return 'xmlInput'
  return null
}

function backPage(page: Page): { page: Page; search?: string } {
  if (typeof page === 'object' && page.args.length)
    return {
      page: { ...page, args: page.args.slice(0, -1) },
      search: page.args.at(-1),
    }
  return { page: 'root' }
}

function CommandPrompt({
  page,
  actionsOnly,
  search,
  openPage,
  runInEditor,
}: {
  page: Page
  actionsOnly: boolean
  search: string
  openPage: (page: Page) => void
  runInEditor: RunInEditor
}) {
  if (typeof page === 'object')
    return (
      <XmlArguments
        prompt={page}
        search={search}
        onNext={openPage}
        runInEditor={runInEditor}
      />
    )
  if (page !== 'addPrefix')
    return (
      <CommandEmpty>
        {page === 'prefix'
          ? m.prefix_none()
          : actionsOnly && page === 'root'
            ? m.palette_actions_empty()
            : m.palette_empty()}
      </CommandEmpty>
    )
  const prefix = readPrefix(search)
  if (!prefix)
    return (
      <CommandEmpty>
        {search ? m.prefix_invalid() : m.prefix_hint()}
      </CommandEmpty>
    )
  return (
    <CommandItem
      value="addPrefix"
      onSelect={() =>
        runInEditor((editor) => editSelectedPrefixes(editor, prefix))
      }
    >
      <IconTagPlus />
      {m.prefix_apply({ prefix })}
    </CommandItem>
  )
}

function searchPlaceholder(page: Page, actionsOnly: boolean) {
  if (typeof page === 'object')
    return page.command.action === 'case'
      ? m.xml_choose_case()
      : fields[page.command.fields[page.args.length]]()
  if (page === 'compare') return m.compare_placeholder()
  if (page === 'type') return m.file_type_placeholder()
  if (page === 'addPrefix') return m.prefix_add_placeholder()
  if (page === 'prefix') return m.prefix_placeholder()
  return actionsOnly ? m.palette_actions_placeholder() : m.palette_placeholder()
}

function XmlArguments({
  prompt: { command, args },
  search,
  onNext,
  runInEditor,
}: {
  prompt: XmlPrompt
  search: string
  onNext: (page: XmlPrompt) => void
  runInEditor: RunInEditor
}) {
  const Icon = command.icon
  if (command.action === 'case')
    return (
      <>
        <CommandEmpty>{m.palette_empty()}</CommandEmpty>
        <CommandGroup heading={command.label()}>
          {tagCases.map(({ label, apply }, index) => (
            <CommandItem
              key={label()}
              value={label()}
              onSelect={() =>
                runInEditor((view) => runXml(view, 'case', [String(index)]))
              }
            >
              <Icon />
              {label()}
              <CommandShortcut className="font-mono tracking-normal">
                {apply('product_name')}
              </CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
      </>
    )
  const field = command.fields[args.length]
  const input = readArgument(field, search)
  const last = command.fields.length === args.length + 1
  if (input === null) {
    return (
      <CommandEmpty>
        {!search
          ? fields[field]()
          : field === 'uri'
            ? m.xml_invalid_uri()
            : m.xml_invalid_field()}
      </CommandEmpty>
    )
  }
  const values = [...args, input]
  return (
    <CommandGroup heading={command.label()}>
      <CommandItem
        value="xmlInput"
        onSelect={() => {
          if (last) runInEditor((view) => runXml(view, command.action, values))
          else onNext({ command, args: values })
        }}
      >
        <Icon />
        <span className="truncate font-mono">{values.join(' → ')}</span>
        <CommandShortcut>{last ? m.xml_apply() : m.xml_next()}</CommandShortcut>
      </CommandItem>
    </CommandGroup>
  )
}

/** The tag prefixes in the active file, to pick the one to remove. */
function PrefixCommands({
  name,
  onSelect,
}: {
  name: string
  onSelect: (prefix: string) => void
}) {
  // Read as the page opens; nothing edits the file while it is open.
  const [prefixes] = useState(activeTagPrefixes)
  if (prefixes.length === 0) return null
  return (
    <CommandGroup heading={m.prefix_heading({ name })}>
      {prefixes.map(({ prefix, count }) => (
        <CommandItem
          key={prefix}
          value={`${prefix}:`}
          onSelect={() => onSelect(prefix)}
        >
          <IconTagMinus />
          <span className="truncate font-mono">{prefix}:</span>
          <CommandShortcut className="tracking-normal tabular-nums">
            {m.highlight_matches({ count })}
          </CommandShortcut>
        </CommandItem>
      ))}
    </CommandGroup>
  )
}

/** The types the active file can be read as, its current one checked. */
function TypeCommands({
  file,
  onSelect,
}: {
  file: { id: string; name: string }
  onSelect: (language: DocLanguage) => void
}) {
  const type = useFileType(file.id)
  if (!type) return null
  return (
    <CommandGroup heading={m.file_type_heading({ name: file.name })}>
      {FILE_TYPES.map((option) => (
        <CommandItem
          key={option.value}
          value={`type ${option.value} ${option.label()}`}
          disabled={!canReadAs(type.content, option.value)}
          onSelect={() => onSelect(option.value)}
        >
          <IconFileSettings />
          {option.label()}
          {option.value === type.language && (
            <IconCheck className="size-3 text-muted-foreground" />
          )}
        </CommandItem>
      ))}
    </CommandGroup>
  )
}

type Run = (fn: () => void, focus?: 'editor') => void

function RootCommands({
  actionsOnly,
  files,
  activeId,
  view,
  comparing,
  run,
  runInEditor,
  onCompare,
  onChangeType,
  onXml,
  onPrefix,
  onOpenFromDisk,
}: {
  actionsOnly: boolean
  files: Array<WorkspaceFile>
  activeId: string | null
  /** The editor showing the active file, if one does. */
  view: EditorView | undefined
  comparing: boolean
  run: Run
  runInEditor: RunInEditor
  onCompare: () => void
  onChangeType: () => void
  onXml: (command: XmlPrompt['command']) => void
  onPrefix: (page: PrefixPage) => void
  onOpenFromDisk: () => void
}) {
  return (
    <>
      {!actionsOnly && (
        <>
          <OpenFiles files={files} activeId={activeId} run={run} />
          {activeId && <CommandSeparator />}
        </>
      )}
      {activeId && (
        <>
          <CurrentFile
            activeId={activeId}
            files={files}
            view={view}
            comparing={comparing}
            run={run}
            runInEditor={runInEditor}
            onCompare={onCompare}
            onChangeType={onChangeType}
          />
          <Edit
            run={run}
            runInEditor={view && runInEditor}
            onPrefix={onPrefix}
          />
          {view && view.state.facet(docLanguage) === 'xml' && (
            <CommandGroup heading={m.xml_group()}>
              {xmlCommands.map((command) => {
                const { action, label, icon: Icon } = command
                return (
                  <CommandItem
                    key={action}
                    value={label()}
                    keywords={['xml']}
                    onSelect={() => {
                      if (command.fields.length || action === 'case')
                        onXml(command)
                      else runInEditor((editor) => runXml(editor, action))
                    }}
                  >
                    <Icon />
                    {label()}
                    {action === 'clear' && (
                      <CommandShortcut>{m.xml_clear_hint()}</CommandShortcut>
                    )}
                    {(action === 'unused' ||
                      action === 'missing' ||
                      action === 'rename' ||
                      action === 'select') && (
                      <CommandShortcut>{m.prefix_file()}</CommandShortcut>
                    )}
                  </CommandItem>
                )
              })}
            </CommandGroup>
          )}
          {!actionsOnly && <Profiles run={run} />}
        </>
      )}
      {!actionsOnly && <Workspace run={run} onOpenFromDisk={onOpenFromDisk} />}
      {view && <TransformCommands runInEditor={runInEditor} />}
    </>
  )
}

function OpenFiles({
  files,
  activeId,
  run,
}: {
  files: Array<WorkspaceFile>
  activeId: string | null
  run: Run
}) {
  return (
    <CommandGroup heading={m.palette_files()}>
      {files.map((file) => (
        <CommandItem
          key={file.id}
          value={`${file.name} ${file.id}`}
          onSelect={() => run(() => setActive(file.id))}
        >
          <FileIcon file={file} />
          <span className="truncate font-mono">{file.name}</span>
          {file.id === activeId && (
            <IconCheck className="size-3 text-muted-foreground" />
          )}
        </CommandItem>
      ))}
      <CommandItem onSelect={() => run(() => openSearch(), 'editor')}>
        <IconListSearch />
        {m.find_in_files()}
        <CommandShortcut>
          <ShortcutKeys shortcut={shortcuts.findInFiles} />
        </CommandShortcut>
      </CommandItem>
    </CommandGroup>
  )
}

function FoldCommands({
  view,
  runInEditor,
}: {
  view: EditorView | undefined
  runInEditor: RunInEditor
}) {
  const language = view?.state.facet(docLanguage)
  if (language !== 'xml' && language !== 'json') return null
  return (
    <>
      <CommandItem
        keywords={['fold']}
        onSelect={() => runInEditor((editor) => foldFile(editor, true))}
      >
        <IconFold />
        {m.find_fold_all()}
      </CommandItem>
      <CommandItem
        keywords={['unfold']}
        onSelect={() => runInEditor((editor) => foldFile(editor, false))}
      >
        <IconFoldDown />
        {m.find_unfold_all()}
      </CommandItem>
    </>
  )
}

/** Actions on the file in the editor. */
function CurrentFile({
  activeId,
  files,
  view,
  comparing,
  run,
  runInEditor,
  onCompare,
  onChangeType,
}: {
  activeId: string
  files: Array<WorkspaceFile>
  view: EditorView | undefined
  comparing: boolean
  run: Run
  runInEditor: RunInEditor
  onCompare: () => void
  onChangeType: () => void
}) {
  const type = useFileType(activeId)
  const writesDisk = useCanWriteDisk()
  const activeFile = files.find((f) => f.id === activeId)
  return (
    <>
      <CommandGroup heading={m.palette_current()}>
        {view &&
          searchCommands.map(
            ({ label, shortcut, icon: Icon, command, needsSelection }) => (
              <CommandItem
                key={shortcut.key}
                disabled={
                  needsSelection &&
                  (view.state.selection.main.empty ||
                    view.state.selection.ranges.length > 1)
                }
                onSelect={() => runInEditor(command)}
              >
                <Icon />
                {label()}
                <CommandShortcut>
                  <ShortcutKeys shortcut={shortcut} />
                </CommandShortcut>
              </CommandItem>
            ),
          )}
        <FoldCommands view={view} runInEditor={runInEditor} />
        {type && canFormat(type.language) && (
          <CommandItem onSelect={() => run(formatActive)}>
            <IconWand />
            {m.action_format()}
            <CommandShortcut>
              <ShortcutKeys shortcut={shortcuts.format} />
            </CommandShortcut>
          </CommandItem>
        )}
        <CommandItem onSelect={() => run(() => askRename(activeId))}>
          <IconPencil />
          {m.file_rename()}
          <CommandShortcut>
            <ShortcutKeys shortcut={shortcuts.rename} />
          </CommandShortcut>
        </CommandItem>
        {activeFile && type && (
          <CommandItem onSelect={onChangeType}>
            <IconFileSettings />
            {m.file_change_type()}
          </CommandItem>
        )}
        <CommandItem onSelect={() => run(() => downloadFile(activeId))}>
          <IconDownload />
          {m.file_download()}
        </CommandItem>
        {type?.language === 'md' && (
          <CommandItem
            onSelect={() =>
              run(() => exportMarkdownPdf({ kind: 'file', id: activeId }))
            }
          >
            <IconDownload />
            {m.md_pdf_export()}
          </CommandItem>
        )}
        {writesDisk && (
          <CommandItem onSelect={() => run(() => void saveAs(activeId))}>
            <IconDeviceFloppy />
            {m.file_save_disk()}
            <CommandShortcut>
              <ShortcutKeys shortcut={shortcuts.saveAs} />
            </CommandShortcut>
          </CommandItem>
        )}
        <CommandItem onSelect={() => run(() => void copyFile(activeId))}>
          <IconCopy />
          {m.file_copy()}
        </CommandItem>
        <CommandItem
          keywords={[m.share_keywords()]}
          onSelect={() => run(() => setShareOpen(true))}
        >
          <IconShare2 />
          <div className="flex flex-col">
            {m.share_copy()}
            <span className="text-xs text-muted-foreground">
              {m.share_copy_hint()}
            </span>
          </div>
        </CommandItem>
        {type && files.length > 1 && (
          <CommandItem onSelect={onCompare}>
            <IconGitCompare />
            {m.compare_with()}
          </CommandItem>
        )}
        {comparing && (
          <CommandItem onSelect={() => run(endCompare)}>
            <IconGitCompare />
            {m.compare_close()}
            <CommandShortcut>
              <Kbd>Esc</Kbd>
            </CommandShortcut>
          </CommandItem>
        )}
      </CommandGroup>
      {view && activeFile && type && (
        <ConvertCommands
          name={activeFile.name}
          language={type.language}
          run={run}
        />
      )}
    </>
  )
}

/** More words to find a format by. */
const CONVERT_WORDS: Partial<Record<DocLanguage, string>> = {
  sql: 'insert',
  md: 'table',
}

/** The other formats the file's data can be written in, each as a new file. */
function ConvertCommands({
  name,
  language,
  run,
}: {
  name: string
  language: DocLanguage
  run: Run
}) {
  const targets = convertTargets(language)
  if (!targets.length) return null
  return (
    <>
      <CommandSeparator />
      <CommandGroup heading={m.convert()}>
        {FILE_TYPES.map(({ value, label }) => {
          const target = targets.find((option) => option === value)
          if (!target) return null
          const title = m.convert_to({ type: label() })
          return (
            <CommandItem
              key={target}
              value={`${title} ${CONVERT_WORDS[target] ?? ''}`}
              onSelect={() => run(() => convertActive(target))}
            >
              <IconFileExport />
              <span className="shrink-0">{title}</span>
              <CommandShortcut className="min-w-0 truncate pl-4 font-mono tracking-normal">
                {typedName(name, target)}
              </CommandShortcut>
            </CommandItem>
          )
        })}
      </CommandGroup>
    </>
  )
}

function Edit({
  run,
  runInEditor,
  onPrefix,
}: {
  run: Run
  runInEditor?: RunInEditor
  onPrefix: (page: PrefixPage) => void
}) {
  // Read as the menu opens; nothing edits the file while it is open.
  const [depth] = useState(historyDepth)
  // SQL, ZPL, Markdown and text files have no tags to highlight or fill in;
  // every text file has variables.
  const plain = useSelector(editorStore, (s) => isPlain(s.doc.language))
  const vars = useSelector(editorStore, (s) => hasVariables(s.doc.language))
  const xml = useSelector(editorStore, (s) => s.doc.language === 'xml')
  return (
    <>
      <CommandSeparator />
      <CommandGroup heading={m.palette_edit()}>
        <CommandItem
          disabled={depth.undo === 0}
          onSelect={() => run(undoActive)}
        >
          <IconArrowBackUp />
          {m.edit_undo()}
          <CommandShortcut>
            <ShortcutKeys shortcut={shortcuts.undo} />
          </CommandShortcut>
        </CommandItem>
        <CommandItem
          disabled={depth.redo === 0}
          onSelect={() => run(redoActive)}
        >
          <IconArrowForwardUp />
          {m.edit_redo()}
          <CommandShortcut>
            <ShortcutKeys shortcut={shortcuts.redo} />
          </CommandShortcut>
        </CommandItem>
        <CommandItem onSelect={() => run(openHistory)}>
          <IconHistory />
          {m.history_title()}
        </CommandItem>
        {!plain && (
          <>
            <CommandItem onSelect={() => run(() => void highlightAtCursor())}>
              <IconHighlight />
              {m.highlight_at_cursor()}
              <CommandShortcut>
                <ShortcutKeys shortcut={shortcuts.highlight} />
              </CommandShortcut>
            </CommandItem>
            <CommandItem onSelect={() => run(() => void applyDefaultsActive())}>
              <IconReplace />
              {m.defaults_apply()}
              <CommandShortcut>
                <ShortcutKeys shortcut={shortcuts.applyDefaults} />
              </CommandShortcut>
            </CommandItem>
          </>
        )}
        {vars && (
          <CommandItem onSelect={() => run(resolveVarsActive)}>
            <IconVariable />
            {m.vars_resolve()}
            <CommandShortcut>
              <ShortcutKeys shortcut={shortcuts.resolveVars} />
            </CommandShortcut>
          </CommandItem>
        )}
        {xml && runInEditor && (
          <>
            <CommandItem
              keywords={[m.prefix_keywords()]}
              onSelect={() => onPrefix('addPrefix')}
            >
              <IconTagPlus />
              {m.prefix_add_selection()}
            </CommandItem>
            <CommandItem
              keywords={[m.prefix_keywords()]}
              onSelect={() =>
                runInEditor((editor) => editSelectedPrefixes(editor, null))
              }
            >
              <IconTagMinus />
              {m.prefix_remove_selection()}
            </CommandItem>
          </>
        )}
        {xml && (
          <CommandItem
            value={m.prefix_remove()}
            keywords={[m.prefix_keywords()]}
            onSelect={() => onPrefix('prefix')}
          >
            <IconTagMinus />
            {m.prefix_remove()}
            <CommandShortcut>{m.prefix_file()}</CommandShortcut>
          </CommandItem>
        )}
      </CommandGroup>
    </>
  )
}

function Profiles({ run }: { run: Run }) {
  const profiles = useProfiles()
  const activeProfile = useActiveProfile()
  if (!activeProfile) return null
  return (
    <>
      <CommandSeparator />
      <CommandGroup heading={m.profiles_title()}>
        {profiles.map((profile, index) => (
          <CommandItem
            key={profile.id}
            value={`profile ${profile.name} ${profile.id}`}
            onSelect={() => run(() => void switchProfile(profile.id))}
          >
            <IconStack2 />
            <ProfileTag profile={profile} className="max-w-60" />
            {profile.id === activeProfile.id && (
              <IconCheck className="size-3 text-muted-foreground" />
            )}
            {profileShortcuts[index] && (
              <CommandShortcut>
                <ShortcutKeys shortcut={profileShortcuts[index]} />
              </CommandShortcut>
            )}
          </CommandItem>
        ))}
        {profiles.length > 1 && (
          <CommandItem onSelect={() => run(switchToNextProfile)}>
            <IconStack2 />
            {m.profile_next()}
            <CommandShortcut>
              <ShortcutKeys shortcut={shortcuts.nextProfile} />
            </CommandShortcut>
          </CommandItem>
        )}
        <CommandItem
          onSelect={() => run(() => setProfileDialog({ mode: 'create' }))}
        >
          <IconPlus />
          {m.profile_new()}
        </CommandItem>
        <CommandItem
          onSelect={() =>
            run(() =>
              setProfileDialog({
                mode: 'clone',
                profileId: activeProfile.id,
              }),
            )
          }
        >
          <IconCopyPlus />
          <span className="truncate">
            {m.profile_clone({ name: activeProfile.name })}
          </span>
        </CommandItem>
        <CommandItem
          onSelect={() =>
            run(() =>
              setProfileDialog({
                mode: 'edit',
                profileId: activeProfile.id,
              }),
            )
          }
        >
          <IconPencil />
          <span className="truncate">
            {m.profile_edit({ name: activeProfile.name })}
          </span>
        </CommandItem>
        {profiles.length > 1 && (
          <CommandItem
            onSelect={() => run(() => askDeleteProfile(activeProfile.id))}
          >
            <IconTrash />
            <span className="truncate">
              {m.profile_delete({ name: activeProfile.name })}
            </span>
          </CommandItem>
        )}
      </CommandGroup>
    </>
  )
}

/** Ways to rewrite the selected text, each with an example. */
function TransformCommands({ runInEditor }: { runInEditor: RunInEditor }) {
  return transformGroups.map(({ scope, heading, transforms }) => (
    <Fragment key={scope}>
      <CommandSeparator />
      <CommandGroup heading={heading()}>
        {transforms.map((transform) => (
          <CommandItem
            key={transform.id}
            // The name first: matches near the start rank higher.
            value={`${transform.label()} ${transform.keywords?.() ?? ''} transform ${transform.id}`}
            onSelect={() =>
              runInEditor((view) => applyTransform(view, transform, scope))
            }
          >
            <IconTransform />
            <span className="shrink-0">{transform.label()}</span>
            <CommandShortcut className="min-w-0 truncate pl-4 font-mono tracking-normal">
              {exampleText(transform)}
            </CommandShortcut>
          </CommandItem>
        ))}
      </CommandGroup>
    </Fragment>
  ))
}

/** New and opened files, workspace data and preferences. */
function Workspace({
  run,
  onOpenFromDisk,
}: {
  run: Run
  onOpenFromDisk: () => void
}) {
  const split = useSelector(sessionStore, (s) => (s.panes?.length ?? 0) > 1)
  const zoomed = useSelector(sessionStore, (s) => !!s.zoomed)
  const app = useDesktop()
  const canOpenFolders = useCanOpenFolders()
  const codeFont = useSelector(editorPrefs, (s) => s.codeFont)
  const codeSize = useSelector(editorPrefs, (s) => s.codeSize)
  const markdownLive = useSelector(editorPrefs, (s) => s.markdownLive)
  const sidebarRight = useSelector(editorPrefs, (s) => s.sidebarRight)
  const canInstall = useSelector(installStore, (prompt) => !!prompt)
  return (
    <>
      <CommandSeparator />
      <CommandGroup heading={m.palette_file()}>
        {split && (
          <CommandItem onSelect={() => run(joinPanes)}>
            <IconColumnsOff />
            {m.pane_join()}
          </CommandItem>
        )}
        {split && (
          <CommandItem onSelect={() => run(() => setZoomed(!zoomed))}>
            {zoomed ? <IconArrowsMinimize /> : <IconArrowsMaximize />}
            {zoomed ? m.pane_restore() : m.pane_maximize()}
          </CommandItem>
        )}
        <CommandItem onSelect={() => run(newFile)}>
          <IconFilePlus />
          {m.file_new()}
          <CommandShortcut>
            <ShortcutKeys
              shortcut={app ? desktopShortcuts.newFile : shortcuts.newFile}
            />
          </CommandShortcut>
        </CommandItem>
        <CommandItem onSelect={() => run(newZplFile)}>
          {m.file_new_zpl()}
        </CommandItem>
        <CommandItem onSelect={() => run(newJsonFile)}>
          <IconFilePlus />
          {m.file_new_json()}
          <CommandShortcut>
            <ShortcutKeys shortcut={shortcuts.newJsonFile} />
          </CommandShortcut>
        </CommandItem>
        <CommandItem onSelect={() => run(newMarkdownFile)}>
          <IconMarkdown />
          {m.file_new_md()}
        </CommandItem>
        <CommandItem onSelect={() => run(newTextFile)}>
          <IconTxt />
          {m.file_new_txt()}
        </CommandItem>
        <CommandItem onSelect={() => run(onOpenFromDisk)}>
          <IconFolderOpen />
          {m.file_open_disk()}
          <CommandShortcut>
            <ShortcutKeys shortcut={shortcuts.openFile} />
          </CommandShortcut>
        </CommandItem>
        {canOpenFolders && (
          <CommandItem onSelect={() => run(() => void openFolder())}>
            <IconFolderRoot />
            {m.folder_open_menu()}
          </CommandItem>
        )}
      </CommandGroup>
      <CommandSeparator />
      <CommandGroup heading={m.palette_data()}>
        <CommandItem onSelect={() => run(() => setArchiveOpen(true))}>
          <IconTrash />
          {m.archive_title()}
        </CommandItem>
        <CommandItem onSelect={() => run(downloadBackup)}>
          <IconDatabaseExport />
          {m.backup_create()}
        </CommandItem>
        <CommandItem onSelect={() => run(pickBackup)}>
          <IconDatabaseImport />
          {m.backup_restore()}
        </CommandItem>
      </CommandGroup>
      <CommandSeparator />
      <CommandGroup heading={m.palette_preferences()}>
        <CommandItem onSelect={() => run(() => openSettings())}>
          <IconSettings />
          {m.settings_open()}
        </CommandItem>
        {canInstall && (
          <CommandItem onSelect={() => run(installApp)}>
            <IconDeviceDesktopDown />
            {m.app_install()}
          </CommandItem>
        )}
        <CommandItem onSelect={() => run(toggleTheme)}>
          <IconMoon />
          {m.theme_toggle()}
        </CommandItem>
        <CommandItem onSelect={() => run(toggleWordWrap)}>
          <IconTextWrap />
          {m.word_wrap_toggle()}
          <CommandShortcut>
            <ShortcutKeys shortcut={shortcuts.wordWrap} />
          </CommandShortcut>
        </CommandItem>
        <CommandItem onSelect={() => run(toggleSidebarSide)}>
          {sidebarRight ? <IconLayoutSidebar /> : <IconLayoutSidebarRight />}
          {sidebarRight ? m.sidebar_move_left() : m.sidebar_move_right()}
        </CommandItem>
        <CommandItem onSelect={() => run(toggleMarkdownLive)}>
          <IconEyeEdit />
          {m.md_live_toggle()}
          {markdownLive && (
            <IconCheck className="size-3 text-muted-foreground" />
          )}
        </CommandItem>
        {codeFonts.map((font) => (
          <CommandItem
            key={font.id}
            onSelect={() => run(() => void setCodeFont(font.id))}
          >
            <IconTypography />
            {m.code_font_option({ font: font.name })}
            {font.id === codeFont && (
              <IconCheck className="size-3 text-muted-foreground" />
            )}
          </CommandItem>
        ))}
        {codeSizes.map((size) => (
          <CommandItem key={size} onSelect={() => run(() => setCodeSize(size))}>
            <IconTextSize />
            {m.code_size_option({ size })}
            {size === codeSize && (
              <IconCheck className="size-3 text-muted-foreground" />
            )}
          </CommandItem>
        ))}
      </CommandGroup>
    </>
  )
}
