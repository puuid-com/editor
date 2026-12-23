import { describe, expect, it } from 'vitest'

import { leadIn, searchRowAction, searchRows } from './search-rows'

const hit = (from: number) => ({
  from,
  length: 1,
  line: 1,
  before: '',
  text: 'x',
  after: '',
})
const groups = [
  { id: 'a', name: 'a', hits: [hit(0), hit(4)] },
  { id: 'b', name: 'b', hits: [hit(2)] },
]

describe('search result rows', () => {
  it('lists each file over its matches, unless folded', () => {
    const keys = (folded: Array<string>) =>
      searchRows(groups, new Set(folded)).map((row) => row.key)
    expect(keys([])).toEqual(['a', 'a:0', 'a:4', 'b', 'b:2'])
    expect(keys(['a'])).toEqual(['a', 'b', 'b:2'])
  })

  it('moves through the rows, folds files and opens matches', () => {
    const rows = searchRows(groups, new Set(['b']))
    const act = (index: number, key: string) =>
      searchRowAction(rows, index, key)
    expect(act(0, 'ArrowUp')).toEqual({ type: 'field' })
    expect(act(0, 'ArrowDown')).toEqual({ type: 'focus', index: 1 })
    expect(act(3, 'ArrowDown')).toEqual({ type: 'focus', index: 3 })
    expect(act(2, 'ArrowLeft')).toEqual({ type: 'focus', index: 0 })
    expect(act(0, 'ArrowLeft')).toEqual({ type: 'fold' })
    expect(act(3, 'ArrowRight')).toEqual({ type: 'unfold' })
    expect(act(2, 'Enter')).toEqual({ type: 'open' })
    expect(act(0, 'x')).toBeNull()
  })

  it('cuts long text before a match so the match stays in sight', () => {
    expect(leadIn('    <a>', 10)).toBe('<a>')
    expect(leadIn('<customer id="', 5)).toBe('… id="')
  })
})
