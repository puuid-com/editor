import { afterEach, describe, expect, it } from 'vitest'

import {
  followFind,
  openSearch,
  searchStore,
  showFiles,
  stopFollowing,
  updateFollowed,
  updateSearch,
} from './search-store'

const terms = (query: string) => ({
  query,
  matchCase: false,
  wholeWord: false,
  regexp: false,
})
const initial = searchStore.state
const state = () => {
  const { shown, query, scope, only } = searchStore.state
  return { shown, query, scope, only }
}

afterEach(() => searchStore.setState(() => initial))

describe('search following the find bar', () => {
  it('lists what the bar finds, then gives the sidebar back', () => {
    updateSearch({ query: 'old', only: '*.xml' })
    expect(followFind(terms('a'))).toBe(true)
    updateFollowed(terms('ab'))
    expect(state()).toEqual({
      shown: true,
      query: 'ab',
      scope: 'file',
      only: '',
    })
    expect(stopFollowing()).toBe(true)
    expect(state()).toEqual({
      shown: false,
      query: 'old',
      scope: 'all',
      only: '*.xml',
    })
  })

  it('leaves a search of other files alone', () => {
    openSearch(terms('everywhere'))
    expect(followFind(terms('a'))).toBe(false)
    updateFollowed(terms('ab'))
    expect(stopFollowing()).toBe(false)
    expect(state()).toMatchObject({ shown: true, query: 'everywhere' })
  })

  it('stays once it is changed by hand, or searches all files', () => {
    followFind(terms('a'))
    updateSearch({ query: 'b' })
    updateFollowed(terms('ab'))
    expect(stopFollowing()).toBe(false)
    expect(state()).toMatchObject({ shown: true, query: 'b', scope: 'file' })

    showFiles()
    updateSearch({ scope: 'all' })
    followFind(terms('c'))
    openSearch()
    expect(stopFollowing()).toBe(false)
    expect(state()).toMatchObject({ shown: true, query: 'c', scope: 'all' })
  })

  it('goes away for the files, and comes back when the bar is asked for again', () => {
    followFind(terms('a'))
    showFiles()
    updateFollowed(terms('ab'))
    expect(state()).toMatchObject({ shown: false, query: '' })
    expect(followFind(terms('ab'))).toBe(true)
  })
})
