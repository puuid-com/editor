import { describe, expect, it } from 'vitest'

import { closestCommand, scoreCommand } from './command-search'

describe('scoreCommand', () => {
  it('leaves out letters scattered over a command', () => {
    const share = 'Share link… The file and its profile travel inside the link.'
    expect(scoreCommand(share, 'sort')).toBe(0)
    expect(scoreCommand(share, 'link')).toBeGreaterThan(0)
  })

  it('finds words in any order, word starts and other names', () => {
    expect(scoreCommand('Sort lines A to Z', 'lines sort')).toBeGreaterThan(0)
    expect(scoreCommand('New JSON file', 'nj')).toBeGreaterThan(0)
    expect(scoreCommand('untitled 1234', 'title')).toBeGreaterThan(0)
    expect(scoreCommand('Share link…', 'url', ['url'])).toBeGreaterThan(0)
  })
})

describe('closestCommand', () => {
  it('takes the best match, wherever it is listed', () => {
    const root = document.createElement('div')
    for (const [value, disabled] of [
      ['untitled 1234', false],
      ['Title', true],
      ['Title Case', false],
    ] as const) {
      const item = document.createElement('div')
      item.setAttribute('cmdk-item', '')
      item.setAttribute('data-value', value)
      item.setAttribute('data-disabled', String(disabled))
      root.appendChild(item)
    }
    expect(closestCommand(root, 'title')?.value).toBe('Title Case')
    expect(closestCommand(root, 'zebra')).toBeNull()
  })
})
