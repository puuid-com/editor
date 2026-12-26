import { filesCollection } from '#/lib/store/files'
import { profilesCollection } from '#/lib/store/profiles'
import type {
  DataStep,
  Row,
  RowChange,
  Step,
  TextStep,
} from '#/lib/store/history'
import { m } from '#/paraglide/messages'

/** What a step was about, which picks its icon. */
export type StepKind =
  | 'typed'
  | 'deleted'
  | 'pasted'
  | 'edited'
  | 'file'
  | 'folder'
  | 'profile'
  | 'pin'
  | 'highlight'
  | 'default'
  | 'variable'
  | 'theme'
  | 'settings'

export interface StepLabel {
  kind: StepKind
  title: string
  /** The text or the name it was about. */
  detail?: string
  /** The detail reads as code rather than a name. */
  code?: boolean
  /** The file or profile it was in. */
  place?: string
}

const SNIPPET = 80

/** The start of `text` on one line. */
const snippet = (text: string) => text.replaceAll(/\s+/g, ' ').trim()

/** The first text a step added and the first it removed, on one line each. */
function changedText({ changes, before }: TextStep) {
  let added = ''
  let removed = ''
  let line = false
  changes?.iterChanges((from, to, _newFrom, _newTo, inserted) => {
    line ||= inserted.lines > 1
    added ||= snippet(inserted.sliceString(0, SNIPPET))
    removed ||= snippet(before.sliceString(from, Math.min(to, from + SNIPPET)))
  })
  return { added, removed, line }
}

/** Edits named by what made them: the longest matching event wins. */
const EDITS: Record<string, () => string> = {
  'delete.dedent': m.step_indented,
  'input.complete': m.step_completed,
  'input.copyline': m.step_moved_text,
  'input.defaults': m.step_defaults,
  'input.format': m.step_formatted,
  'input.indent': m.step_indented,
  'input.prefix': m.step_prefix,
  'input.replace': m.step_replaced,
  'input.sync': m.step_sync,
  'input.transform': m.step_transform,
  'input.tree': m.step_tree,
  'input.vars': m.step_vars,
  'input.xml': m.step_xml,
  move: m.step_moved_text,
}

/** Those that change one value, shown with it. The rest change many at once. */
const ONE_VALUE = new Set(['input.complete', 'input.replace', 'input.tree'])

const isEvent = (event: string, name: string) =>
  event === name || event.startsWith(`${name}.`)

function textLabel(step: TextStep): StepLabel {
  const { added, removed, line } = changedText(step)
  const { event } = step
  const place = filesCollection.get(step.fileId)?.name
  const label = (kind: StepKind, title: string, detail = added || removed) => ({
    kind,
    title,
    detail: detail || undefined,
    code: true,
    place,
  })
  const named = Object.keys(EDITS).find((name) => isEvent(event, name))
  if (named)
    return label(
      'edited',
      EDITS[named](),
      ONE_VALUE.has(named) ? undefined : '',
    )
  if (isEvent(event, 'input.paste') || isEvent(event, 'input.drop'))
    return label('pasted', m.step_pasted())
  if (isEvent(event, 'delete.cut'))
    return label('deleted', m.step_cut(), removed)
  if (added) {
    const typed = isEvent(event, 'input.type') || isEvent(event, 'delete')
    return typed
      ? label('typed', m.step_typed())
      : label('edited', m.step_edited())
  }
  if (line) return label('typed', m.step_new_line(), '')
  if (removed) return label('deleted', m.step_deleted())
  return label(
    'typed',
    isEvent(event, 'input.type') ? m.step_typed() : m.step_edited(),
  )
}

const text = (row: Row | undefined, field: string) => {
  const value = row?.[field]
  return typeof value === 'string' ? value : ''
}

/** How a change to a row reads: added, removed, or the first field that has a name. */
interface RowNames {
  kind: StepKind
  /** The field that names the row. */
  name: string
  added?: () => string
  removed?: () => string
  fields?: Record<string, (change: RowChange) => string>
  changed: () => string
}

// In the order that names a step best: deleting a profile also moves its
// files and removes its pins, and is still about the profile.
const ROWS: Record<string, RowNames> = {
  profiles: {
    kind: 'profile',
    name: 'name',
    added: m.step_profile_created,
    removed: m.step_profile_deleted,
    fields: { name: m.step_profile_renamed, color: m.step_profile_color },
    changed: m.step_profile_changed,
  },
  folders: {
    kind: 'folder',
    name: 'name',
    added: m.step_folder_created,
    removed: m.step_folder_deleted,
    fields: { name: m.step_folder_renamed },
    changed: m.step_folder_moved,
  },
  files: {
    kind: 'file',
    name: 'name',
    fields: {
      deletedAt: ({ after }) =>
        after?.deletedAt === null
          ? m.step_file_restored()
          : m.step_file_deleted(),
      name: m.step_file_renamed,
      folderId: m.step_file_moved,
      profileId: m.step_file_profile,
      vars: ({ after }) =>
        after?.vars === false ? m.step_file_vars_off() : m.step_file_vars_on(),
    },
    changed: m.step_file_label,
  },
  pins: {
    kind: 'pin',
    name: 'tag',
    added: m.step_pin_added,
    removed: m.step_pin_removed,
    changed: m.step_pin_moved,
  },
  highlights: {
    kind: 'highlight',
    name: 'tag',
    added: m.step_highlight_added,
    removed: m.step_highlight_removed,
    fields: {
      color: m.step_highlight_color,
      enabled: ({ after }) =>
        after?.enabled ? m.step_highlight_shown() : m.step_highlight_hidden(),
    },
    changed: m.step_highlight_color,
  },
  defaults: {
    kind: 'default',
    name: 'key',
    added: m.step_default_added,
    removed: m.step_default_removed,
    changed: m.step_default_changed,
  },
  variables: {
    kind: 'variable',
    name: 'name',
    added: m.step_variable_set,
    removed: m.step_variable_removed,
    changed: m.step_variable_set,
  },
}

function rowTitle(names: RowNames, change: RowChange) {
  if (!change.before) return (names.added ?? names.changed)()
  if (!change.after) return (names.removed ?? names.changed)()
  const changed = new Set(change.fields)
  const field = Object.keys(names.fields ?? {}).find((name) =>
    changed.has(name),
  )
  return field ? names.fields![field](change) : names.changed()
}

/** The profile a rule belongs to, once there are several. */
function profileOf(row: Row | undefined) {
  if (profilesCollection.size < 2) return
  return profilesCollection.get(text(row, 'profileId'))?.name
}

function dataLabel({ rows, custom }: DataStep): StepLabel {
  for (const [source, names] of Object.entries(ROWS)) {
    const changes = rows.filter((change) => change.source.name === source)
    // The profile that was added or removed, over one that was only edited.
    const change =
      changes.find((other) => !other.before || !other.after) ?? changes.at(0)
    if (!change) continue
    const row = change.after ?? change.before
    const name = text(row, names.name)
    const old = text(change.before, names.name)
    const renamed = change.fields.includes(names.name) && old !== name
    const more = changes.length > 1 ? ` +${changes.length - 1}` : ''
    return {
      kind: names.kind,
      title: rowTitle(names, change),
      detail: (renamed ? `${old} → ${name}` : name) + more,
      place: source === 'files' ? undefined : profileOf(row),
    }
  }
  if (custom.some((step) => step.name === 'theme'))
    return { kind: 'theme', title: m.step_theme() }
  return { kind: 'settings', title: m.step_settings() }
}

/** What a step did, in a few words. */
export function stepLabel(step: Step): StepLabel {
  return step.kind === 'text' ? textLabel(step) : dataLabel(step)
}
