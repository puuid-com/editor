import { IconChevronDown, IconPencil, IconPlus } from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import { useMemo } from 'react'

import { PanelSideItems } from './PanelFrame'
import { panelSideLabel } from './panel-side-label'
import { ShortcutKeys } from './ShortcutKeys'
import { setProfileDialog } from './ui-store'
import {
  applyDefaultsActive,
  convertVarsActive,
  resolveVarsActive,
} from '#/components/editor/actions'
import { notify } from './notice-store'
import { editorStore, getText } from '#/components/editor/editor-store'
import { editorPrefs } from '#/components/editor/word-wrap'
import { hlStyle } from '#/components/highlights/hl-style'
import { switchProfile } from '#/components/profiles/actions'
import { Button } from '#/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { Switch } from '#/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '#/components/ui/tooltip'
import { useEnabledDefaults } from '#/hooks/use-defaults'
import {
  useActiveProfile,
  useFileVars,
  useProfiles,
} from '#/hooks/use-profiles'
import { profileShortcuts, shortcuts } from '#/lib/shortcuts'
import { setFileVars } from '#/lib/store/files'
import { profileCss } from '#/lib/store/profiles'
import { sessionStore, setPanelOpen } from '#/lib/store/session'
import { hasVariables, isPlain } from '#/lib/document'
import { defaultSummary } from '#/lib/xml/defaults'
import { varStyles, writeVar } from '#/lib/xml/vars'
import { m } from '#/paraglide/messages'
import type { Shortcut } from '#/lib/shortcuts'
import type { VarStyle } from '#/lib/xml/vars'

const VAR_STYLES: Array<VarStyle> = ['curly', 'angle', 'dollar']
/** The switch's last option: no variables, the text as written. */
const NO_VARS = 'none'

let lastVars = { revision: -1, value: varStyles('') }

/** Variables of the active text, read again only after a new parse. */
function varsAt(revision: number) {
  if (lastVars.revision !== revision)
    lastVars = { revision, value: varStyles(getText()) }
  return lastVars.value
}

/**
 * What the file card says about the active file, a line each: its profile,
 * how its variables are written, its default values and its side panel. A
 * line the file's type has no use for is left out.
 */
export function FileSettings({
  hasPanel,
  movablePanel,
  onRun,
}: {
  hasPanel: boolean
  /** There is room to pick where the side panel sits. */
  movablePanel: boolean
  /** Runs what leaves the card, such as a dialog of its own. */
  onRun: (action: () => void) => void
}) {
  const language = useSelector(editorStore, (s) => s.doc.language)
  return (
    <dl className="grid gap-0.5">
      <ProfileRow onRun={onRun} />
      {hasVariables(language) && <VariablesRow onRun={onRun} />}
      {!isPlain(language) && <DefaultsRow onRun={onRun} />}
      {hasPanel && <PanelRow movable={movablePanel} />}
    </dl>
  )
}

function Row({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-8 items-center gap-2 pl-1 max-md:min-h-11">
      <dt className="min-w-20 flex-1 text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-center gap-1">{children}</dd>
    </div>
  )
}

/**
 * The file's profile, as a menu of every profile: picking one moves the file
 * to it. The menu also edits the current one or makes a new one.
 */
function ProfileRow({ onRun }: { onRun: (action: () => void) => void }) {
  const profiles = useProfiles()
  const active = useActiveProfile()
  if (!active) return null

  return (
    <Row label={m.status_profile()}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            aria-label={m.profile_label({ name: active.name })}
            style={hlStyle(profileCss(active))}
            className="max-w-48 min-w-0 gap-1.5 px-2 max-md:h-11"
          >
            <ProfileDot />
            <span className="truncate">{active.name}</span>
            <IconChevronDown className="text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel>{m.profiles_title()}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={active.id}
            onValueChange={(id) => void switchProfile(id)}
          >
            {profiles.map((profile, index) => {
              const shortcut = profileShortcuts.at(index)
              return (
                <DropdownMenuRadioItem
                  key={profile.id}
                  value={profile.id}
                  style={hlStyle(profileCss(profile))}
                >
                  <ProfileDot />
                  <span className="truncate">{profile.name}</span>
                  {shortcut && (
                    <span className="ml-auto">
                      <ShortcutKeys shortcut={shortcut} />
                    </span>
                  )}
                </DropdownMenuRadioItem>
              )
            })}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() =>
              onRun(() =>
                setProfileDialog({ mode: 'edit', profileId: active.id }),
              )
            }
          >
            <IconPencil />
            {m.profile_edit({ name: active.name })}
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => onRun(() => setProfileDialog({ mode: 'create' }))}
          >
            <IconPlus />
            {m.profile_new()}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </Row>
  )
}

function ProfileDot() {
  return <span aria-hidden className="size-2 shrink-0 rounded-full bg-(--hl)" />
}

/** How the file's variables are written, and filling them in. */
function VariablesRow({ onRun }: { onRun: (action: () => void) => void }) {
  const fileId = useSelector(editorStore, (s) => s.fileId)
  const vars = useSelector(editorStore, (s) => varsAt(s.revision))
  const on = useFileVars(fileId)
  if (!fileId) return null
  if (on && vars.count === 0)
    return (
      <Row label={m.variables_tab()}>
        <Nothing>{m.vars_none()}</Nothing>
      </Row>
    )
  return (
    <Row label={m.variables_tab()}>
      <VarStyleSwitch fileId={fileId} on={on} style={vars.style} />
      <RowButton
        label={m.vars_resolve()}
        detail={on ? m.status_vars_count({ count: vars.count }) : m.vars_off()}
        shortcut={shortcuts.resolveVars}
        disabled={!on}
        onClick={() => onRun(resolveVarsActive)}
      >
        {m.vars_confirm()}
        <Count value={on ? vars.count : 0} />
      </RowButton>
    </Row>
  )
}

/** The profile's default values this file doesn't have yet. */
function DefaultsRow({ onRun }: { onRun: (action: () => void) => void }) {
  const doc = useSelector(editorStore, (s) => s.doc)
  const rules = useEnabledDefaults()
  const count = useMemo(
    () =>
      defaultSummary(doc.nodes, rules).reduce((n, rule) => n + rule.count, 0),
    [doc, rules],
  )
  return (
    <Row label={m.defaults_tab()}>
      {count === 0 ? (
        <Nothing
          title={
            rules.length === 0 ? m.defaults_none() : m.defaults_unchanged()
          }
        >
          {rules.length === 0 ? m.defaults_unset() : m.defaults_all_set()}
        </Nothing>
      ) : (
        <RowButton
          label={m.defaults_apply()}
          detail={m.status_defaults_count({ count })}
          shortcut={shortcuts.applyDefaults}
          onClick={() => onRun(applyDefaultsActive)}
        >
          {m.defaults_confirm()}
          <Count value={count} />
        </RowButton>
      )}
    </Row>
  )
}

/** The panel beside the code: whether it shows, and on which side. */
function PanelRow({ movable }: { movable: boolean }) {
  const open = useSelector(sessionStore, (s) => s.panelOpen)
  const side = useSelector(editorPrefs, (s) => s.panelSide)
  return (
    <Row label={m.card_panel()}>
      {open && movable && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="px-2"
              aria-label={m.panel_position()}
            >
              {panelSideLabel(side)}
              <IconChevronDown className="text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <PanelSideItems />
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <Switch
        size="sm"
        checked={open}
        onCheckedChange={setPanelOpen}
        aria-label={m.card_panel()}
        className="mr-2"
      />
    </Row>
  )
}

/**
 * The bracket style the file's variables share; picking one rewrites them
 * all. The last option turns variables off, so the text is read as written.
 */
function VarStyleSwitch({
  fileId,
  on,
  style,
}: {
  fileId: string
  on: boolean
  style: VarStyle | null
}) {
  const item =
    'h-6 min-w-0 px-1.5 font-mono text-[10.5px] font-normal text-muted-foreground data-[state=on]:bg-foreground data-[state=on]:text-background max-md:h-8'
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      spacing={0}
      aria-label={m.vars_convert()}
      value={on ? (style ?? '') : NO_VARS}
      onValueChange={(value) => {
        if (!value) return
        if (value === NO_VARS) {
          void setFileVars(fileId, false).then(() =>
            notify.info(m.vars_turned_off()),
          )
          return
        }
        const next = value as VarStyle
        if (on) convertVarsActive(next)
        else
          void setFileVars(fileId, true).then(() => {
            if (next !== style) convertVarsActive(next)
          })
      }}
      className="shrink-0"
    >
      {VAR_STYLES.map((option) => (
        <ToggleGroupItem
          key={option}
          value={option}
          aria-label={m.status_vars_switch({ style: writeVar('x', option) })}
          className={item}
        >
          {writeVar('x', option)}
        </ToggleGroupItem>
      ))}
      <ToggleGroupItem
        value={NO_VARS}
        aria-label={m.status_vars_none()}
        title={m.status_vars_none()}
        className={item}
      >
        {m.vars_style_none()}
      </ToggleGroupItem>
    </ToggleGroup>
  )
}

/** Stands in for a line's controls when there is nothing to act on. */
function Nothing({
  title,
  children,
}: {
  title?: string
  children: React.ReactNode
}) {
  return (
    <span className="px-2 text-muted-foreground/70" title={title}>
      {children}
    </span>
  )
}

/** Muted count after an action's label; nothing when zero. */
function Count({ value }: { value: number }) {
  if (value === 0) return null
  return (
    <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
      {value}
    </span>
  )
}

/** A line's action. Its tooltip spells it out, with its shortcut. */
function RowButton({
  label,
  detail,
  shortcut,
  ...props
}: React.ComponentProps<typeof Button> & {
  label: string
  detail: string
  shortcut: Shortcut
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 px-2 max-md:h-11"
          {...props}
        />
      </TooltipTrigger>
      <TooltipContent className="flex items-center gap-2">
        <span className="flex flex-col">
          {label}
          <span className="opacity-70">{detail}</span>
        </span>
        <ShortcutKeys shortcut={shortcut} />
      </TooltipContent>
    </Tooltip>
  )
}
