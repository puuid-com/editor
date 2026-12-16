import { beforeEach, describe, expect, it } from 'vitest'
import { persistedStore } from './persist'

beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
})

describe('persistedStore with a fallback', () => {
  it('saves every change to both storages', () => {
    const store = persistedStore(
      'test-both',
      () => sessionStorage,
      { n: 0 },
      {
        fallback: () => localStorage,
      },
    )
    store.setState(() => ({ n: 2 }))
    expect(sessionStorage.getItem('xml-editor:test-both')).toBe('{"n":2}')
    expect(localStorage.getItem('xml-editor:test-both')).toBe('{"n":2}')
  })

  it('starts from the fallback when the storage is empty', () => {
    localStorage.setItem('xml-editor:test-new-tab', '{"n":3}')
    const store = persistedStore(
      'test-new-tab',
      () => sessionStorage,
      { n: 0, m: 1 },
      {
        fallback: () => localStorage,
      },
    )
    expect(store.state).toEqual({ n: 3, m: 1 })
  })

  it('prefers what the storage holds over the fallback', () => {
    sessionStorage.setItem('xml-editor:test-reload', '{"n":4}')
    localStorage.setItem('xml-editor:test-reload', '{"n":5}')
    const store = persistedStore(
      'test-reload',
      () => sessionStorage,
      { n: 0 },
      {
        fallback: () => localStorage,
      },
    )
    expect(store.state).toEqual({ n: 4 })
  })
})
