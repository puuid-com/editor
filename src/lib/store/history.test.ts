import { ChangeSet, EditorSelection, Text } from '@codemirror/state'
import { Store } from '@tanstack/store'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { createFile, filesCollection, renameFile, saveContent } from './files'
import { findHighlight, highlightsCollection, setHighlight } from './highlights'
import {
  STEPS_KEPT,
  STEP_LIMIT,
  flushHistory,
  goToStep,
  historyDepths,
  historySteps,
  noteTextReplay,
  recordStep,
  recordTextEdit,
  redoStep,
  resetHistory,
  setTextRunner,
  undoStep,
  watchStore,
  withoutHistory,
} from './history'
import { findPin, pinTag, pinsCollection } from './pins'
import { deleteProfile } from './profile-actions'
import { createProfile, profilesCollection, updateProfile } from './profiles'
import { workspaceReady } from './workspace'

beforeAll(() => workspaceReady())

beforeEach(() => {
  withoutHistory(() => {
    for (const c of [pinsCollection, highlightsCollection, filesCollection])
      for (const row of [...c.values()]) c.delete(row.id)
  })
  resetHistory()
})

/** What each file reads, as the editors would show it. */
const texts = new Map<string, string>()
let log: Array<string> = []

beforeEach(() => {
  texts.clear()
  log = []
  setTextRunner({
    run: (step, direction) => {
      if (!texts.has(step.fileId)) return false
      const [from, to] =
        direction === 'undo'
          ? [step.after, step.before]
          : [step.before, step.after]
      expect(texts.get(step.fileId)).toBe(from.toString())
      texts.set(step.fileId, to.toString())
      log.push(`${direction} ${step.fileId}`)
      return true
    },
    flush: () => undefined,
  })
})

/** Types `insert` at the end of a file. */
function type(fileId: string, insert: string, joined = false) {
  const before = texts.get(fileId) ?? ''
  texts.set(fileId, before + insert)
  const selection = EditorSelection.single(0)
  recordTextEdit(
    {
      fileId,
      event: 'input.type',
      changes: ChangeSet.of({ from: before.length, insert }, before.length),
      before: Text.of([before]),
      after: Text.of([before + insert]),
      selectionBefore: selection,
      selection,
    },
    joined,
  )
}

const pinned = (tag: string) => !!findPin(tag)
const marks = () =>
  historySteps().steps.map((step) =>
    step.done ? 'done' : step.trail ? 'aside' : 'ahead',
  )

describe('history', () => {
  it('undoes and redoes a pin', () => {
    pinTag('Body')
    flushHistory()
    expect(findPin('Body')).toBeDefined()
    undoStep(null)
    expect(findPin('Body')).toBeUndefined()
    redoStep(null)
    expect(findPin('Body')).toBeDefined()
  })

  it('takes back a recolour without losing the rule', () => {
    setHighlight('Body', 'red')
    flushHistory()
    setHighlight('Body', 'blue')
    flushHistory()
    undoStep(null)
    expect(findHighlight('Body')?.color).toBe('red')
    undoStep(null)
    expect(findHighlight('Body')).toBeUndefined()
  })

  it('keeps text and other changes in the order they were made', () => {
    type('a', '1')
    pinTag('Body')
    flushHistory()
    type('a', '2')
    undoStep('a')
    expect(texts.get('a')).toBe('1')
    expect(pinned('Body')).toBe(true)
    undoStep('a')
    expect(pinned('Body')).toBe(false)
    undoStep('a')
    expect(texts.get('a')).toBe('')
    expect(undoStep('a')).toBe(false)
  })

  it("skips another file's text until it is open", () => {
    pinTag('Body')
    flushHistory()
    type('b', '1')
    undoStep('a')
    expect(log).toEqual([])
    expect(pinned('Body')).toBe(false)
    expect(historyDepths('b').undo).toBe(1)
  })

  it('drops the redo steps once something new happens', () => {
    pinTag('Body')
    flushHistory()
    undoStep(null)
    pinTag('Header')
    flushHistory()
    expect(historyDepths(null).redo).toBe(0)
    expect(redoStep(null)).toBe(false)
  })

  it('leaves text saves to the editor and undoes renames', async () => {
    const file = withoutHistory(() => createFile('a.xml', '<a/>'))
    saveContent({ id: file.id, content: '<b/>' })
    flushHistory()
    expect(historyDepths(null).undo).toBe(0)
    renameFile(file.id, 'b.xml')
    flushHistory()
    undoStep(null)
    expect(filesCollection.get(file.id)?.name).toBe('a.xml')
    expect(filesCollection.get(file.id)?.content).toBe('<b/>')
  })

  it('makes an action that waits on its writes one step', async () => {
    const profile = await createProfile({ name: 'Temp' })
    updateProfile(profile.id, { color: 'red' })
    await pinsCollection.insert({
      id: 'pin',
      tag: 'Body',
      createdAt: 0,
      profileId: profile.id,
    }).isPersisted.promise
    flushHistory()
    await deleteProfile(profile.id)
    // The deletes wait on one another; the step ends after the last.
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(historyDepths(null).undo).toBe(2)
    undoStep(null)
    expect(profilesCollection.get(profile.id)?.color).toBe('red')
    expect(pinsCollection.get('pin')?.profileId).toBe(profile.id)
    undoStep(null)
    expect(profilesCollection.has(profile.id)).toBe(false)
    expect(pinsCollection.has('pin')).toBe(false)
  })

  it('undoes watched stores and custom steps', () => {
    const store = watchStore(new Store({ wrap: false }), 'test')
    store.setState((s) => ({ ...s, wrap: true }))
    let theme = 'dark'
    recordStep({
      name: 'theme',
      undo: () => (theme = 'light'),
      redo: () => (theme = 'dark'),
    })
    flushHistory()
    undoStep(null)
    expect(store.state.wrap).toBe(false)
    expect(theme).toBe('light')
    redoStep(null)
    expect(store.state.wrap).toBe(true)
    expect(theme).toBe('dark')
  })

  it('goes to any moment and back, in every file', () => {
    type('a', '1')
    pinTag('Body')
    flushHistory()
    type('b', '2')
    type('a', '3')
    const { steps } = historySteps()
    goToStep(steps[0])
    expect([texts.get('a'), texts.get('b'), pinned('Body')]).toEqual([
      '1',
      '',
      false,
    ])
    expect(marks()).toEqual(['done', 'ahead', 'ahead', 'ahead'])
    goToStep(steps[2])
    expect([texts.get('a'), texts.get('b'), pinned('Body')]).toEqual([
      '1',
      '2',
      true,
    ])
    goToStep(null)
    expect([texts.get('a'), texts.get('b'), pinned('Body')]).toEqual([
      '',
      '',
      false,
    ])
    expect(historySteps().at).toBeNull()
    goToStep(steps[3])
    expect(texts.get('a')).toBe('13')
    expect(historySteps().at).toBe(steps[3])
  })

  it('keeps the steps a new change left behind, to go back to', () => {
    type('a', '1')
    type('a', '2')
    type('a', '3')
    undoStep('a')
    undoStep('a')
    type('a', 'x')
    expect(redoStep('a')).toBe(false)
    expect(marks()).toEqual(['done', 'aside', 'aside', 'done'])
    const { steps } = historySteps()
    goToStep(steps[1])
    expect(texts.get('a')).toBe('12')
    expect(marks()).toEqual(['done', 'done', 'ahead', 'aside'])
    // Redo goes on from there, and undo back to where the two met.
    redoStep('a')
    expect(texts.get('a')).toBe('123')
    goToStep(steps[3])
    expect(texts.get('a')).toBe('1x')
    undoStep('a')
    expect(texts.get('a')).toBe('1')
  })

  it('returns to steps left behind on a line that was left behind', () => {
    type('a', '1')
    undoStep('a')
    type('a', '2')
    type('a', '3')
    goToStep(historySteps().steps[1])
    type('a', '4')
    const { steps } = historySteps()
    for (const [index, text] of ['1', '2', '23', '24'].entries()) {
      goToStep(steps[index])
      expect(texts.get('a')).toBe(text)
    }
  })

  it("leaves other files' edits out of what a new change replaces", () => {
    type('a', '1')
    type('b', '2')
    undoStep('a')
    type('b', '3')
    const { steps } = historySteps()
    expect(marks()).toEqual(['aside', 'done', 'done'])
    // The moment right after it was typed, before anything was in b.
    goToStep(steps[0])
    expect([texts.get('a'), texts.get('b')]).toEqual(['1', ''])
    goToStep(steps[2])
    expect([texts.get('a'), texts.get('b')]).toEqual(['', '23'])
  })

  it('adds what is typed on to the step before', () => {
    type('a', 'h')
    type('a', 'i', true)
    const { steps } = historySteps()
    expect(steps).toHaveLength(1)
    expect(steps[0]).toMatchObject({ kind: 'text', after: Text.of(['hi']) })
    undoStep('a')
    expect(texts.get('a')).toBe('')
    redoStep('a')
    expect(texts.get('a')).toBe('hi')
  })

  it("follows a file's own undo", () => {
    type('a', '1')
    noteTextReplay('a', 'undo')
    expect(historyDepths('a')).toEqual({ undo: 0, redo: 1 })
    noteTextReplay('a', 'redo')
    expect(historyDepths('a')).toEqual({ undo: 1, redo: 0 })
  })

  it('lets go of the steps of a file that is gone', () => {
    type('a', '1')
    type('b', '2')
    type('a', '3')
    texts.delete('b')
    goToStep(historySteps().steps[0])
    expect(historySteps().steps).toHaveLength(2)
    expect(texts.get('a')).toBe('1')
  })

  it('leaves alone a file that was closed for good', async () => {
    const file = withoutHistory(() => createFile('a.xml', '<a/>'))
    renameFile(file.id, 'b.xml')
    flushHistory()
    await filesCollection.delete(file.id).isPersisted.promise
    undoStep(null)
    expect(filesCollection.has(file.id)).toBe(false)
  })

  it('keeps the latest steps, and only those it can return to', () => {
    type('a', '1')
    undoStep('a')
    type('b', '.')
    undoStep('b')
    for (let i = 0; i < STEP_LIMIT; i++) type('c', '')
    const { steps, trimmed } = historySteps()
    expect(trimmed).toBe(true)
    expect(steps.length).toBeLessThanOrEqual(STEP_LIMIT)
    expect(steps.length).toBeGreaterThanOrEqual(STEPS_KEPT)
    expect(steps.every((step) => step.done)).toBe(true)
  })
})
