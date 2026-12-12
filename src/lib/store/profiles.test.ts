import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import type * as persist from './persist'
import type * as profiles from './profiles'
import type * as profileActions from './profile-actions'
import type * as files from './files'
import type * as highlights from './highlights'
import type * as pins from './pins'
import type * as defaults from './defaults'
import type * as variables from './variables'
import type * as session from './session'
import type * as switching from '#/components/profiles/actions'

// Modules load after localStorage holds data from before profiles and
// IndexedDB, to test the migration, so they are imported dynamically.
type Store = typeof persist &
  typeof profiles &
  typeof profileActions &
  typeof files &
  typeof highlights &
  typeof pins &
  typeof defaults &
  typeof variables &
  typeof session &
  typeof switching

let s: Store

function legacyItem(data: Record<string, unknown>) {
  return { versionKey: crypto.randomUUID(), data }
}

beforeAll(async () => {
  localStorage.clear()
  localStorage.setItem(
    'xml-editor:format',
    JSON.stringify({ formatOnSave: true, sort: 'asc' }),
  )
  localStorage.setItem(
    'xml-editor:highlights',
    JSON.stringify({
      's:h1': legacyItem({
        id: 'h1',
        tag: 'item',
        color: 'red',
        enabled: true,
        createdAt: 1,
      }),
      // Broken: no colour. It shouldn't cost the other rows.
      's:h2': legacyItem({ id: 'h2', tag: 'x', enabled: true, createdAt: 2 }),
    }),
  )
  localStorage.setItem(
    'xml-editor:files',
    JSON.stringify({
      's:f1': legacyItem({
        id: 'f1',
        name: 'old.xml',
        content: '<a/>',
        order: 1,
        writer: 'x',
        deletedAt: null,
      }),
    }),
  )
  vi.resetModules()
  ;(globalThis as Record<string, unknown>).__xmlEditorSingletons = undefined
  s = Object.assign(
    {},
    await import('./persist'),
    await import('./profiles'),
    await import('./profile-actions'),
    await import('./files'),
    await import('./highlights'),
    await import('./pins'),
    await import('./defaults'),
    await import('./variables'),
    await import('./session'),
    await import('#/components/profiles/actions'),
  )
  await (await import('./workspace')).workspaceReady()
})

describe('migration', () => {
  it('moves existing settings into a default profile', () => {
    const [profile] = s.profilesList()
    expect(profile).toMatchObject({ id: 'default', name: 'Default' })
    expect(profile.format).toMatchObject({
      formatOnSave: true,
      sort: 'asc',
      // Not stored back then, so they stay as they were: off.
      trimVars: false,
      joinLines: false,
    })
    expect(localStorage.getItem('xml-editor:format')).toBeNull()
    expect(s.highlightsCollection.get('h1')?.profileId).toBe('default')
    expect(s.filesCollection.get('f1')?.profileId).toBe('default')
    // Moved out of localStorage once in IndexedDB.
    expect(localStorage.getItem('xml-editor:files')).toBeNull()
    // Kept where it was, since IndexedDB refused the broken row.
    expect(s.highlightsCollection.has('h2')).toBe(false)
    expect(localStorage.getItem('xml-editor:highlights')).toContain('h2')
  })
})

describe('profiles', () => {
  afterEach(async () => {
    vi.restoreAllMocks()
    await s.settleWrites()
  })
  beforeEach(() => {
    for (const profile of s.profilesList().slice(1)) {
      s.profilesCollection.delete(profile.id)
    }
    for (const file of [...s.filesCollection.values()]) {
      s.filesCollection.delete(file.id)
    }
    s.setActive(null)
  })

  it('starts a new profile with every cleanup on', async () => {
    const { format } = await s.createProfile({ name: 'New' })
    expect(format).toMatchObject({
      formatOnSave: true,
      removeEmptyLines: true,
      joinLines: true,
      trimVars: true,
    })
  })

  it('gives each file the settings of its own profile', async () => {
    const work = await s.createProfile({ name: 'Work' })
    const a = s.createFile('a.xml')
    const b = s.createFile('b.xml', '', work.id)

    s.setActive(a.id)
    s.setHighlight('price')
    s.pinTag('total')
    s.setDefault('currency', 'CAD')
    s.setFormatSetting('trimVars', false)

    s.setActive(b.id)
    expect(s.activeProfileId()).toBe(work.id)
    expect(s.findHighlight('price')).toBeUndefined()
    expect(s.findPin('total')).toBeUndefined()
    expect(s.enabledDefaults()).toEqual([])
    expect(s.activeFormat().trimVars).toBe(true)

    await s.switchProfile('default')
    expect(s.findHighlight('price')).toBeDefined()
    expect(s.activeFormat().trimVars).toBe(false)
    expect(s.filesCollection.get(b.id)?.profileId).toBe('default')
  })

  it('adds to the custom sort order and switches to it', () => {
    const file = s.createFile('sorted.xml')
    s.setActive(file.id)
    expect(s.activeFormat().customOrder).toEqual([])
    s.addToCustomOrder(['b', 'a'])
    s.addToCustomOrder(['a', 'c'])
    expect(s.activeFormat()).toMatchObject({
      sort: 'custom',
      customOrder: ['b', 'a', 'c'],
    })
    s.addToCustomOrder(['ns:c', 'ns:d'])
    expect(s.activeFormat().customOrder).toEqual(['b', 'a', 'c', 'd'])
    s.removeFromCustomOrder('ns:d')
    s.removeFromCustomOrder('a')
    expect(s.activeFormat().customOrder).toEqual(['b', 'c'])
    s.setFormatSetting('sort', 'asc')
    s.setCustomOrder([])
  })

  it('clones every setting and rule into an independent profile', async () => {
    const file = s.createFile('a.xml')
    s.setActive(file.id)
    s.setHighlight('id', 'teal')
    s.pinTag('name')
    s.setVariable('host', 'dev.example.com')
    s.setFormatSetting('removeEmptyLines', false)

    const copy = (await s.cloneProfile('default', { name: 'Copy' }))!
    expect(copy.format.removeEmptyLines).toBe(false)
    expect(s.findHighlight('id', copy.id)?.color).toBe('teal')
    expect(s.findPin('name', copy.id)).toBeDefined()
    expect(s.findVariable('host', copy.id)?.value).toBe('dev.example.com')

    s.setHighlight('id', 'red')
    s.setVariable('host', 'prod.example.com', copy.id)
    expect(s.findHighlight('id', copy.id)?.color).toBe('teal')
    expect(s.variableValues().get('host')).toBe('dev.example.com')
    expect(s.variableValues(copy.id).get('host')).toBe('prod.example.com')
  })

  it('deletes a profile with its rules and moves its files', async () => {
    const temp = await s.createProfile({ name: 'Temp' })
    const file = s.createFile('a.xml', '', temp.id)
    s.setActive(file.id)
    s.setHighlight('gone')
    s.setVariable('gone', 'x')

    expect(await s.deleteProfile(temp.id)).toMatchObject({ id: 'default' })
    expect(s.profilesCollection.has(temp.id)).toBe(false)
    expect(s.filesCollection.get(file.id)?.profileId).toBe('default')
    expect(
      [...s.highlightsCollection.values()].some((r) => r.tag === 'gone'),
    ).toBe(false)
    expect(
      [...s.variablesCollection.values()].some((v) => v.name === 'gone'),
    ).toBe(false)

    expect(await s.deleteProfile('default')).toBeUndefined()
    expect(s.profilesCollection.has('default')).toBe(true)
  })

  it('cycles and picks profiles for the active file', async () => {
    const second = await s.createProfile({ name: 'Second' })
    const file = s.createFile('a.xml')
    s.setActive(file.id)

    s.switchToNextProfile()
    return vi.waitFor(() => {
      expect(s.activeProfileId()).toBe(second.id)
      s.switchToProfileAt(0)
      return vi.waitFor(() => expect(s.activeProfileId()).toBe('default'))
    })
  })

  it('rejects profile creation when persistence fails', async () => {
    await s.settleWrites()
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })
    await expect(s.createProfile({ name: 'Refused' })).rejects.toThrow('Full')
    expect(s.profilesList().some((profile) => profile.name === 'Refused')).toBe(
      false,
    )
  })

  it('waits for cloned rules to persist', async () => {
    await s.setVariable('clone-me', 'value', 'default')!.isPersisted.promise
    const put = IDBObjectStore.prototype.put
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
      this: IDBObjectStore,
      ...args
    ) {
      if (this.name === 'variables')
        throw new DOMException('Full', 'QuotaExceededError')
      return put.apply(this, args)
    })
    await expect(
      s.cloneProfile('default', { name: 'Incomplete' }),
    ).rejects.toThrow('Full')
  })

  it.each(['variables', 'profiles'])(
    'rejects a failed %s deletion instead of reporting completion',
    async (store) => {
      const profile = await s.createProfile({ name: 'Keep me' })
      await s.setVariable('owned', 'value', profile.id)!.isPersisted.promise
      await s.settleWrites()
      const remove = IDBObjectStore.prototype.delete
      vi.spyOn(IDBObjectStore.prototype, 'delete').mockImplementation(function (
        this: IDBObjectStore,
        ...args
      ) {
        if (this.name === store)
          throw new DOMException('Refused', 'UnknownError')
        return remove.apply(this, args)
      })
      await expect(s.deleteProfile(profile.id)).rejects.toThrow('Refused')
      expect(s.profilesCollection.has(profile.id)).toBe(true)
      expect(await s.profilesCollection.utils.exportData()).toEqual(
        expect.arrayContaining([expect.objectContaining({ id: profile.id })]),
      )
    },
  )

  it('opens files in the profile whose files they are shaped like', async () => {
    const other = await s.createProfile({ name: 'Other' })
    const file = s.createFile('a.xml', '<b:Order><b:Id>1</b:Id></b:Order>')
    s.setActive(file.id)
    await s.switchProfile(other.id)
    expect(s.profilesCollection.get(other.id)?.samples).toHaveLength(1)
    // Remembered once the file is gone, values aside.
    s.filesCollection.delete(file.id)
    const guess = s.profileGuesser()
    expect(guess('n.xml', '<b:Order><b:Id>2</b:Id></b:Order>')).toBe(other.id)
    expect(guess('n.xml', '<a:Order><a:Id>2</a:Id></a:Order>')).toBeNull()
  })

  it('keeps a shape in the profile it last went to', async () => {
    const other = await s.createProfile({ name: 'Other' })
    const file = s.createFile('a.xml', '<b:Order/>')
    s.setActive(file.id)
    await s.switchProfile(other.id)
    await s.switchProfile('default')
    expect(s.profilesCollection.get(other.id)?.samples).toEqual([])
    expect(s.profilesCollection.get('default')?.samples).toHaveLength(1)
  })

  it('keeps a profile switch made while a content save is pending', async () => {
    const other = await s.createProfile({ name: 'Other' })
    const file = s.createFile('a.xml', '<old/>')
    const pending = s.saveContent({ id: file.id, content: '<new/>' })
    await s.setFileProfile(file.id, other.id)
    await pending.isPersisted.promise
    expect(s.filesCollection.get(file.id)).toMatchObject({
      content: '<new/>',
      profileId: other.id,
    })
    const stored = await s.filesCollection.utils.exportData()
    expect(stored.find((row) => row.id === file.id)?.profileId).toBe(other.id)
  })
})
