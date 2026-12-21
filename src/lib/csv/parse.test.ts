import { describe, expect, it } from 'vitest'

import { csvFields, delimiterOf, isCsv, parseCsv } from './parse'
import type { CsvRow } from './parse'

const values = (text: string) => {
  const csv = parseCsv(text)
  const read = (row: CsvRow) =>
    csvFields(text, row, csv.delimiter).map((field) => field.value)
  return { header: csv.header && read(csv.header), rows: csv.rows.map(read) }
}

describe('delimiterOf', () => {
  it.each([
    [',', 'id,name\n1,Ana'],
    [';', 'id;name\n1;Ana'],
    ['\t', 'id\tname\n1\tAna'],
    ['|', 'id|name\n1|Ana'],
  ])('finds %j', (delimiter, text) => {
    expect(delimiterOf(text)).toBe(delimiter)
  })

  it('tells decimal commas from delimiters', () => {
    expect(delimiterOf('1,5;2,5;3,5\n4,5;5,5;6,5')).toBe(';')
    expect(delimiterOf('name\ttotal\nAna\t1,50\nBob\t2,75')).toBe('\t')
  })

  it('ignores delimiters inside quotes', () => {
    expect(delimiterOf('name,note\nAna,"a;b;c"\nBob,"d;e;f"')).toBe(',')
  })

  it('follows the line Excel names it on', () => {
    expect(delimiterOf('sep=^\r\na^b\r\n1^2')).toBe('^')
  })

  it('is a comma when nothing gives it away', () => {
    expect(delimiterOf('')).toBe(',')
    expect(delimiterOf('name\nAna')).toBe(',')
  })
})

describe('parseCsv', () => {
  it('reads quoted delimiters, quotes and line breaks', () => {
    const text = 'id,note\n1,"a, ""b"""\n2,"two\nlines"\n3,'
    expect(values(text)).toEqual({
      header: ['id', 'note'],
      rows: [
        ['1', 'a, "b"'],
        ['2', 'two\nlines'],
        ['3', ''],
      ],
    })
    expect(parseCsv(text).rows.map((row) => row.line)).toEqual([2, 3, 5])
  })

  it('points at each value, inside its quotes', () => {
    const text = 'id;note\r\n1;"a;b"\r\n'
    const csv = parseCsv(text)
    const [id, note] = csvFields(text, csv.rows[0], csv.delimiter)
    expect(text.slice(id.from, id.to)).toBe('1')
    expect(text.slice(note.from, note.to)).toBe('a;b')
    expect(note.start).toBe(note.from - 1)
  })

  it('keeps short and long rows, and leaves blank lines out', () => {
    const csv = parseCsv('a,b,c\n1\n\n1,2,3,4\n')
    expect(csv.rows.map((row) => [row.line, row.width])).toEqual([
      [2, 1],
      [4, 4],
    ])
    expect(csv.width).toBe(4)
  })

  it('takes the first row as data when it holds numbers or dates', () => {
    expect(values('1,Ana\n2,Bob').header).toBeNull()
    expect(values('2026-01-05,Ana\n2026-01-06,Bob').header).toBeNull()
    expect(values('region,2025,2026\nEast,1,2').header).toEqual([
      'region',
      '2025',
      '2026',
    ])
  })

  it('leaves out the line that names the delimiter', () => {
    const csv = parseCsv('sep=;\na;b\n1;2')
    expect(csv.header?.line).toBe(2)
    expect(csv.rows.map((row) => row.line)).toEqual([3])
  })

  it('survives a quote that never closes, and empty text', () => {
    expect(values('a,b\n1,"open\n2,x').rows).toEqual([['1', '"open\n2,x']])
    expect(parseCsv('')).toMatchObject({ header: null, rows: [], width: 0 })
  })
})

describe('isCsv', () => {
  it('accepts rows that all have the same fields', () => {
    expect(isCsv('id,name\n1,Ana')).toBe(true)
    expect(isCsv('id\tname\n1\tAna\n')).toBe(true)
    expect(isCsv(`id;note\n${'1;"a\nb"\n'.repeat(30)}`)).toBe(true)
  })

  it('leaves prose, code and lists alone', () => {
    expect(isCsv('Hi Bob, thanks\nSee you, Ana')).toBe(false)
    expect(isCsv('first();\nsecond();')).toBe(false)
    expect(isCsv('\tone\n\ttwo')).toBe(false)
    expect(isCsv('| a | b |\n| - | - |')).toBe(false)
    expect(isCsv('a,b')).toBe(false)
    expect(isCsv('')).toBe(false)
  })
})
