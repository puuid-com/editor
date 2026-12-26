import { Store } from '@tanstack/store'
import type { ChangeSet, EditorSelection, Text } from '@codemirror/state'

import { singleton } from './singleton'

// One undo timeline for the whole editor, kept until the page reloads: each
// text edit, in order with every other change people make, such as pins,
// colours, profiles, defaults, variables, renames and preferences. Undo takes
// back the latest of those, so ⌘Z after pinning a tag unpins it, wherever the
// focus is.
//
// Undo and redo go through `line`. A change made after going back replaces
// the steps ahead of it there, but those stay in `steps`, each with the line
// it was on, so `goToStep` can still return to them.
//
// Changes to the stores below are recorded on their own: what one action
// writes, up to its last storage write, becomes one step. Synced changes
// from other browser tabs don't go through these methods, so they never
// land in this tab's history.

export type Row = { id: string } & Record<string, unknown>

/** The collection methods history watches and replays changes through. */
interface HistoryCollection {
  has: (id: string) => boolean
  get: (id: string) => object | undefined
  values: () => Iterable<object>
  insert: (...args: Array<never>) => unknown
  update: (...args: Array<never>) => unknown
  delete: (...args: Array<never>) => unknown
}

interface CollectionOptions {
  /** Whether adding and removing rows is undoable, not only edits. */
  rows?: boolean
  /** The fields an edit of `row` can take back; all of them by default. */
  fields?: (row: Row) => ReadonlyArray<string>
  /** Fields that never count, such as ones the app keeps up by itself. */
  ignore?: ReadonlyArray<string>
}

interface WatchedCollection extends Required<
  Omit<CollectionOptions, 'fields'>
> {
  name: string
  collection: HistoryCollection
  fields?: (row: Row) => ReadonlyArray<string>
}

interface WatchedStore {
  name: string
  store: Store<object>
  set: (state: object) => void
}

export interface RowChange {
  source: WatchedCollection
  id: string
  before?: Row
  after?: Row
  /** For an edit, the fields it changed. */
  fields: ReadonlyArray<string>
}

interface StoreChange {
  source: WatchedStore
  before: object
  after: object
}

/** Undo and redo for changes made outside the stores, such as the theme. */
interface CustomStep {
  name: string
  undo: () => void
  redo: () => void
}

type Direction = 'undo' | 'redo'

interface StepBase {
  /** Goes up in the order the steps were made. */
  id: number
  /** When it was made, or last typed into. */
  at: number
  /** It's in effect, rather than taken back. */
  done: boolean
  /** The line it was on, once another change took its place there. */
  trail?: ReadonlyArray<Step>
  /** Nothing can return to it: too old, or its file is gone. */
  gone?: boolean
}

/** An edit in a file's text, with that text on both sides of it. */
interface TextEdit {
  fileId: string
  /** CodeMirror's name for what made it, such as `input.paste`. */
  event: string
  /** Null when edits from elsewhere came in between. */
  changes: ChangeSet | null
  // Texts share what didn't change, so keeping one per step stays cheap.
  before: Text
  after: Text
  selectionBefore: EditorSelection
  selection: EditorSelection
}

export interface TextStep extends StepBase, TextEdit {
  kind: 'text'
}

export interface DataStep extends StepBase {
  kind: 'data'
  rows: Array<RowChange>
  stores: Array<StoreChange>
  custom: Array<CustomStep>
}

export type Step = TextStep | DataStep

/** Undoes and redoes text steps, which only the editor knows how to. */
interface TextRunner {
  /** Returns whether it could: not once the file is gone. */
  run: (step: TextStep, direction: Direction) => boolean
  /** Shows and saves what `run` did since the last time. */
  flush: () => void
}

interface Group {
  rows: Map<WatchedCollection, Map<string, Row>>
  stores: Map<WatchedStore, object>
  custom: Array<CustomStep>
  /** The step's id, taken first so text typed meanwhile stays after it. */
  id: number
  touches: number
}

/** The most steps kept, and how many are left once there are more. */
export const STEP_LIMIT = 5000
export const STEPS_KEPT = 4500

interface HistoryState {
  /** Every step, in the order they were made. */
  steps: Array<Step>
  /** Those undo and redo go through, in that order too. */
  line: Array<Step>
  nextId: number
  /** Older steps were let go, so the first one isn't where the page began. */
  trimmed: boolean
  group: Group | null
  /** Replaying a step, or making changes that aren't the user's. */
  quiet: number
  settle: () => Promise<unknown>
  text: TextRunner
}

const state = singleton('history', (): HistoryState => ({
  steps: [],
  line: [],
  nextId: 1,
  trimmed: false,
  group: null,
  quiet: 0,
  settle: () => Promise.resolve(),
  text: { run: () => false, flush: () => undefined },
}))

/** Goes up whenever the steps change, for what shows them. */
export const historyStore = singleton('historyStore', () => new Store(0))

function changed() {
  historyStore.setState((version) => version + 1)
}

/** What undoes and redoes the text steps. */
export function setTextRunner(text: TextRunner) {
  state.text = text
}

/** What to wait for before an action counts as finished: its storage writes. */
export function setHistorySettle(settle: () => Promise<unknown>) {
  state.settle = settle
}

/** Runs `run` without recording what it changes, such as automatic upkeep. */
export function withoutHistory<T>(run: () => T): T {
  state.quiet++
  try {
    return run()
  } finally {
    state.quiet--
  }
}

function openGroup() {
  if (state.group) return state.group
  const group: Group = {
    rows: new Map(),
    stores: new Map(),
    custom: [],
    id: state.nextId++,
    touches: 0,
  }
  state.group = group
  void closeLater(group)
  return group
}

// An action is over once its writes are stored and nothing more happened in
// the meantime, so an action that awaits its first write before the next one,
// like deleting a profile, still makes one step.
async function closeLater(group: Group) {
  let seen = -1
  while (state.group === group && seen !== group.touches) {
    seen = group.touches
    await new Promise((resolve) => setTimeout(resolve, 0))
    await state.settle().catch(() => undefined)
  }
  if (state.group === group) flushHistory()
}

function snapshot(source: WatchedCollection) {
  const rows = new Map<string, Row>()
  for (const row of source.collection.values()) {
    rows.set((row as Row).id, row as Row)
  }
  return rows
}

function touchCollection(source: WatchedCollection) {
  if (state.quiet) return
  const group = openGroup()
  group.touches++
  if (!group.rows.has(source)) group.rows.set(source, snapshot(source))
}

/**
 * Records adding, editing and removing rows of `collection` in the undo
 * history, as changes to `name`. Returns the collection.
 */
export function watchCollection<T extends HistoryCollection>(
  collection: T,
  name: string,
  { rows = true, fields, ignore = [] }: CollectionOptions = {},
) {
  const source: WatchedCollection = { name, collection, rows, fields, ignore }
  for (const method of ['insert', 'update', 'delete'] as const) {
    const original = collection[method].bind(collection) as (
      ...args: Array<unknown>
    ) => unknown
    Object.assign(collection, {
      [method]: (...args: Array<unknown>) => {
        touchCollection(source)
        return original(...args)
      },
    })
  }
  return collection
}

/** Records changes to `store` in the undo history, as changes to `name`. Returns the store. */
export function watchStore<T extends object>(store: Store<T>, name: string) {
  const set = store.setState.bind(store)
  const source: WatchedStore = {
    name,
    store,
    set: (next) => set(() => next as T),
  }
  store.setState = (updater) => {
    if (!state.quiet) {
      const group = openGroup()
      group.touches++
      if (!group.stores.has(source)) group.stores.set(source, store.state)
    }
    set(updater)
  }
  return store
}

/** Adds a change made outside the stores to the step being recorded. */
export function recordStep(step: CustomStep) {
  if (state.quiet) return
  const group = openGroup()
  group.touches++
  group.custom.push(step)
}

function same(a: unknown, b: unknown) {
  return a === b || JSON.stringify(a) === JSON.stringify(b)
}

/** The fields an edit between `a` and `b` can take back. */
function editable(source: WatchedCollection, a: Row, b: Row) {
  if (source.fields) {
    // Both sides decide: a file that moved to disk keeps its name there.
    const other = new Set(source.fields(b))
    return source.fields(a).filter((k) => other.has(k))
  }
  const ignored = new Set(source.ignore)
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(
    (k) => k !== 'id' && !k.startsWith('$') && !ignored.has(k),
  )
}

function rowChanges(source: WatchedCollection, before: Map<string, Row>) {
  const after = snapshot(source)
  const out: Array<RowChange> = []
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const old = before.get(id)
    const now = after.get(id)
    if (old === now) continue
    if (!old || !now) {
      if (source.rows)
        out.push({ source, id, before: old, after: now, fields: [] })
      continue
    }
    const fields = editable(source, old, now).filter(
      (k) => !same(old[k], now[k]),
    )
    if (fields.length) out.push({ source, id, before: old, after: now, fields })
  }
  return out
}

/** Ends the step being recorded now instead of when its writes finish. */
export function flushHistory() {
  const group = state.group
  if (!group) return
  state.group = null
  const rows = [...group.rows].flatMap(([source, before]) =>
    rowChanges(source, before),
  )
  const stores = [...group.stores].flatMap(([source, before]) =>
    same(before, source.store.state)
      ? []
      : [{ source, before, after: source.store.state }],
  )
  if (!rows.length && !stores.length && !group.custom.length) return
  const { id, custom } = group
  const at = Date.now()
  add({ kind: 'data', id, at, done: true, rows, stores, custom })
}

/** Puts `step` where its id goes: last, unless it was typed past meanwhile. */
function insert(steps: Array<Step>, step: Step) {
  let i = steps.length
  while (i > 0 && steps[i - 1].id > step.id) i--
  steps.splice(i, 0, step)
}

function add(step: Step) {
  leaveBehind()
  insert(state.line, step)
  insert(state.steps, step)
  trim()
  changed()
}

/** Takes the steps ahead off the line: a new change goes in their place. */
function leaveBehind() {
  const { line } = state
  if (line.every((step) => step.done)) return
  for (const step of line) if (!step.done) step.trail = line
  state.line = line.filter((step) => step.done)
}

/** The steps `step` was made on top of, and itself, on a line it left. */
function pathTo(step: Step) {
  const trail = step.trail ?? []
  return trail.slice(0, trail.indexOf(step) + 1)
}

function trim() {
  if (state.steps.length <= STEP_LIMIT) return
  const old = state.steps.slice(0, state.steps.length - STEPS_KEPT)
  const line = new Set(state.line)
  const settled = old.filter((step) => line.has(step))
  const lost = old.filter((step) => !line.has(step))
  for (const step of old) step.gone = true
  // What was settled can't be taken back any more, nor what was lost made
  // again, so steps that need either are out of reach.
  for (const step of state.steps) {
    if (step.gone || line.has(step)) continue
    const path = new Set(pathTo(step))
    step.gone =
      settled.some((other) => !path.has(other)) ||
      lost.some((other) => path.has(other))
  }
  state.trimmed = true
  sweep()
}

/** Lets go of the steps nothing can return to. */
function sweep() {
  state.steps = state.steps.filter((step) => !step.gone)
  state.line = state.line.filter((step) => !step.gone)
}

const isText = (step: Step, fileId: string): step is TextStep =>
  step.kind === 'text' && step.fileId === fileId

function lastDone(fileId: string) {
  for (let i = state.line.length - 1; i >= 0; i--) {
    const step = state.line[i]
    if (step.done && isText(step, fileId)) return step
  }
}

/**
 * Notes a text edit in a file. `joined` when its editor made it part of the
 * edit before, as while typing.
 */
export function recordTextEdit(
  edit: TextEdit & { changes: ChangeSet },
  joined = false,
) {
  const step = joined ? lastDone(edit.fileId) : undefined
  if (!step) {
    const id = state.nextId++
    add({ kind: 'text', id, at: Date.now(), done: true, ...edit })
    return
  }
  leaveBehind()
  step.changes = step.after.eq(edit.before)
    ? (step.changes?.compose(edit.changes) ?? null)
    : null
  step.after = edit.after
  step.selection = edit.selection
  step.at = Date.now()
  changed()
}

/**
 * Notes that a file's editor undid or redid its latest text step by itself,
 * as the browser's own Undo makes it. Returns the step.
 */
export function noteTextReplay(fileId: string, direction: Direction) {
  const step =
    direction === 'undo'
      ? lastDone(fileId)
      : state.line.find((s): s is TextStep => !s.done && isText(s, fileId))
  if (!step) return
  step.done = direction === 'redo'
  changed()
  return step
}

function plain(row: Row) {
  return Object.fromEntries(
    Object.entries(row).filter(([key]) => !key.startsWith('$')),
  )
}

function applyRow(change: RowChange, target: Row | undefined) {
  const { collection } = change.source
  const run = collection as unknown as {
    insert: (row: object) => unknown
    update: (id: string, edit: (draft: Row) => void) => unknown
    delete: (id: string) => unknown
  }
  if (!target) {
    if (collection.has(change.id)) run.delete(change.id)
    return
  }
  if (!collection.has(change.id)) {
    // An edit to a row that is gone for good, as a closed file of a folder
    // on disk, has nothing left to change.
    if (change.source.rows) run.insert(plain(target))
    return
  }
  if (!change.fields.length) {
    // A row added back over one another tab made meanwhile.
    const current = collection.get(change.id) as Row
    const fields = editable(change.source, current, target)
    run.update(change.id, (draft) => assign(draft, target, fields))
    return
  }
  run.update(change.id, (draft) => assign(draft, target, change.fields))
}

function assign(draft: Row, target: Row, fields: Iterable<string>) {
  for (const key of fields) {
    if (key in target) draft[key] = structuredClone(target[key])
    else delete draft[key]
  }
}

function apply(entry: DataStep, direction: Direction) {
  withoutHistory(() => {
    const rows = direction === 'undo' ? [...entry.rows].reverse() : entry.rows
    for (const change of rows)
      applyRow(change, direction === 'undo' ? change.before : change.after)
    for (const change of entry.stores)
      change.source.set(direction === 'undo' ? change.before : change.after)
    const custom =
      direction === 'undo' ? [...entry.custom].reverse() : entry.custom
    for (const step of custom) step[direction]()
  })
}

/** Undoes or redoes one step. Returns whether it could. */
function replay(step: Step, direction: Direction) {
  if (step.kind === 'text') {
    if (!withoutHistory(() => state.text.run(step, direction))) {
      step.gone = true
      return false
    }
  } else {
    // It may delete or bring back a file whose text the last steps changed.
    showText()
    apply(step, direction)
  }
  step.done = direction === 'redo'
  return true
}

function showText() {
  withoutHistory(() => state.text.flush())
}

function move(direction: Direction, fileId: string | null) {
  flushHistory()
  // Another file's edits wait until that file is open again.
  const next = state.line.filter(
    (step) =>
      step.done === (direction === 'undo') &&
      (step.kind === 'data' || step.fileId === fileId),
  )
  if (direction === 'undo') next.reverse()
  const moved = next.some((step) => replay(step, direction))
  showText()
  sweep()
  changed()
  return moved
}

/** Takes back the latest change, in the text of `fileId` or anywhere but in other files. */
export function undoStep(fileId: string | null) {
  return move('undo', fileId)
}

/** Makes the last undone change again. */
export function redoStep(fileId: string | null) {
  return move('redo', fileId)
}

/**
 * Takes the whole editor to the moment right after `step`, in every file, or
 * to before the first one with null. Nothing is lost on the way: the steps
 * after it are only taken back.
 */
export function goToStep(step: Step | null) {
  flushHistory()
  if (step?.gone) return
  const from = state.line
  const line =
    !step || from.includes(step)
      ? from
      : (step.trail ?? []).filter((other) => !other.gone)
  const target = new Set(step ? line.slice(0, line.indexOf(step) + 1) : [])
  for (let i = from.length - 1; i >= 0; i--)
    if (from[i].done && !target.has(from[i])) replay(from[i], 'undo')
  if (line !== from) {
    for (const other of from) other.trail = from
    for (const other of line) other.trail = undefined
    state.line = line
  }
  for (const other of target) if (!other.done) replay(other, 'redo')
  showText()
  sweep()
  changed()
}

interface StepList {
  version: number
  /** Every step in the order they were made. */
  steps: ReadonlyArray<Step>
  /** The one the editor is at: null before the first. */
  at: Step | null
  trimmed: boolean
}
let listed: StepList = { version: -1, steps: [], at: null, trimmed: false }

/** The steps as of `version`, which `historyStore` holds. */
export function historySteps(version = historyStore.state) {
  if (listed.version === version) return listed
  let at: Step | null = null
  for (const step of state.line) if (step.done) at = step
  // A copy, as the steps are added in place.
  const steps = [...state.steps]
  listed = { version, steps, at, trimmed: state.trimmed }
  return listed
}

/** How many steps undo and redo can take with `fileId` open. */
export function historyDepths(fileId: string | null) {
  const count = (done: boolean) =>
    state.line.filter(
      (step) =>
        step.done === done && (step.kind === 'data' || step.fileId === fileId),
    ).length
  return { undo: count(true) + (state.group ? 1 : 0), redo: count(false) }
}

/** Forgets every step, for tests. */
export function resetHistory() {
  Object.assign(state, { steps: [], line: [], group: null, trimmed: false })
  changed()
}
