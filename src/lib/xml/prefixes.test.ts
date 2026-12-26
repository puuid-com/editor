import { describe, expect, it } from 'vitest'

import { parseXml } from './parse'
import {
  prefixSelection,
  readPrefix,
  removePrefix,
  tagPrefixes,
} from './prefixes'

function apply(
  text: string,
  { changes, count }: ReturnType<typeof removePrefix>,
) {
  let out = text
  for (const c of [...changes].sort((a, b) => b.from - a.from))
    out = out.slice(0, c.from) + c.insert + out.slice(c.to)
  return { text: out, count }
}

const INPUT =
  '<s:Envelope xmlns:s="urn:s"><s:Body a:x="1">Hi <b:i>there</b:i></s:Body><s:E/></s:Envelope>'

describe('tagPrefixes', () => {
  it('counts the tags using each prefix', () => {
    expect(tagPrefixes(parseXml(INPUT).nodes)).toEqual([
      { prefix: 's', count: 3 },
      { prefix: 'b', count: 1 },
    ])
  })
})

describe('removePrefix', () => {
  it('drops only the given prefix from open and close tags', () => {
    expect(apply(INPUT, removePrefix(parseXml(INPUT).nodes, 's'))).toEqual({
      text: '<Envelope xmlns:s="urn:s"><Body a:x="1">Hi <b:i>there</b:i></Body><E/></Envelope>',
      count: 3,
    })
  })

  it('leaves attribute prefixes alone', () => {
    expect(apply(INPUT, removePrefix(parseXml(INPUT).nodes, 'a'))).toEqual({
      text: INPUT,
      count: 0,
    })
  })
})

describe('prefixSelection', () => {
  const text = '<r xmlns:p="urn:p"><a p:id="1"><b/><s:c/></a><a/></r>'
  const { nodes } = parseXml(text)

  it('prefixes selected bare elements once, including self-closing tags', () => {
    const range = { from: text.indexOf('<a '), to: text.indexOf('<a/>') }
    expect(apply(text, prefixSelection(nodes, [range], 'p'))).toEqual({
      text: '<r xmlns:p="urn:p"><p:a p:id="1"><p:b/><s:c/></p:a><a/></r>',
      count: 2,
    })
  })

  it('includes the opening tag when only the closing name is selected', () => {
    const from = INPUT.indexOf('</s:Body>') + 4
    const ranges = [{ from, to: from + 1 }]
    expect(
      apply(INPUT, prefixSelection(parseXml(INPUT).nodes, ranges, null)),
    ).toEqual({
      text: '<s:Envelope xmlns:s="urn:s"><Body a:x="1">Hi <b:i>there</b:i></Body><s:E/></s:Envelope>',
      count: 1,
    })
  })

  it('handles multiple cursors and selections without changing their enclosing tags', () => {
    const positions = ['p:id', '</a>'].map((part) => text.indexOf(part) + 2)
    const ranges = positions.map((from) => ({ from, to: from }))
    ranges.push({ from: text.indexOf('<a/>'), to: text.indexOf('</r>') })
    expect(apply(text, prefixSelection(nodes, ranges, 'n'))).toEqual({
      text: '<r xmlns:p="urn:p"><n:a p:id="1"><b/><s:c/></n:a><n:a/></r>',
      count: 2,
    })
  })

  it('leaves selections of attribute values or plain text alone', () => {
    const ranges = ['urn:s', 'Hi'].map((part) => {
      const from = INPUT.indexOf(part)
      return { from, to: from + part.length }
    })
    expect(
      prefixSelection(parseXml(INPUT).nodes, ranges, null).changes,
    ).toEqual([])
  })
})

describe('readPrefix', () => {
  it('accepts an optional colon, but no invalid or nested prefixes', () => {
    expect(readPrefix(' soap: ')).toBe('soap')
    expect(readPrefix('é_2')).toBe('é_2')
    for (const bad of ['', ':', '1', 's p', 's:p', 'x::', 'xmlns', '<a>'])
      expect(readPrefix(bad)).toBeNull()
  })
})
