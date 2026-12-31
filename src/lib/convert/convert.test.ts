import { describe, expect, it } from 'vitest'

import { convertDocument, convertTargets } from './convert'
import { formatDocument } from '#/lib/document'
import { formatMarkdown } from '#/lib/markdown-format'
import { parseCsv } from '#/lib/csv/parse'
import type { ConvertTarget } from './convert'
import type { DocLanguage } from '#/lib/document'

function convert(
  text: string,
  from: DocLanguage,
  to: ConvertTarget,
  vars?: boolean,
) {
  const result = convertDocument(text, from, to, { name: 'orders', vars })
  if (!result.ok) throw new Error(result.error?.message ?? 'nothing')
  return result
}
const text = (...args: Parameters<typeof convert>) => convert(...args).text

const CSV = `id,sku,total,paid,note
1,0042,19.90,true,"a, ""b"""
2,0043,5,false,
`

const XML = `<?xml version="1.0"?>
<!-- today -->
<s:Envelope xmlns:s="urn:s">
  <s:Body>
    <Order id="1"><Total currency="CAD">19.90</Total><Tag>a</Tag><Tag>b</Tag></Order>
    <Order id="2"><Total currency="USD">5</Total><Note>R&amp;D</Note></Order>
  </s:Body>
</s:Envelope>`

describe('from CSV', () => {
  it('writes one JSON object per row, with typed columns', () => {
    expect(JSON.parse(text(CSV, 'csv', 'json'))).toEqual([
      { id: 1, sku: '0042', total: 19.9, paid: true, note: 'a, "b"' },
      { id: 2, sku: '0043', total: 5, paid: false, note: null },
    ])
  })

  it('keeps a column as text unless every value is a number it can hold', () => {
    const rows = 'a,b,c\n1,1,123456789012345678\n2,x,1\n'
    expect(JSON.parse(text(rows, 'csv', 'json'))).toEqual([
      { a: 1, b: '1', c: '123456789012345678' },
      { a: 2, b: 'x', c: '1' },
    ])
  })

  it('copies numbers as written', () => {
    expect(text('a\n1.50\n', 'csv', 'json')).toContain('"a": 1.50')
  })

  it('tells an empty cell from an empty value', () => {
    expect(JSON.parse(text('a,b\nx,""\ny,\n', 'csv', 'json'))).toEqual([
      { a: 'x', b: '' },
      { a: 'y', b: null },
    ])
  })

  it('names columns that have no name, or share one', () => {
    expect(JSON.parse(text('1,2\n3,4\n', 'csv', 'json'))[0]).toEqual({
      column_1: 1,
      column_2: 2,
    })
    expect(JSON.parse(text('a,a,b\n1,2\n', 'csv', 'json'))[0]).toEqual({
      a: 1,
      a_2: 2,
      b: null,
    })
  })

  it('writes SQL inserts, quoting only the names that need it', () => {
    expect(text("id,order,Ship to\n1,A,O'Neil\n2,,x\n", 'csv', 'sql')).toBe(
      `INSERT INTO orders (id, "order", "Ship to") VALUES\n(1, 'A', 'O''Neil'),\n(2, NULL, 'x');\n`,
    )
  })

  it('lays out wide SQL inserts as Format does, for one row or many', () => {
    const names = Array.from({ length: 12 }, (_, i) => `column_${i}`).join(',')
    for (const rows of [1, 2]) {
      const sql = text(`${names}\n${`${names}\n`.repeat(rows)}`, 'csv', 'sql')
      expect(sql).toContain('INSERT INTO orders (\n\tcolumn_0,\n')
      expect(formatDocument(sql, 'sql', {})).toEqual({ ok: true, text: sql })
    }
  })

  it('starts a new INSERT every 1000 rows', () => {
    const rows = Array.from({ length: 2001 }, (_, i) => i).join('\n')
    const sql = text(`id,x\n${rows.replace(/$/gm, ',1')}`, 'csv', 'sql')
    expect(sql.match(/INSERT INTO/g)).toHaveLength(3)
    expect(sql).toContain('(999, 1);\n\nINSERT INTO orders (id, x) VALUES\n')
  })

  it('writes a Markdown table with numbers on the right', () => {
    expect(text('name,n\na|b,1\n<b>,20\n<<v>>,3\n', 'csv', 'md')).toBe(
      [
        '| name  |   n |',
        '| ----- | --: |',
        '| a\\|b  |   1 |',
        '| \\<b>  |  20 |',
        '| <<v>> |   3 |',
        '',
      ].join('\n'),
    )
  })

  it('writes XML with tag names made valid', () => {
    expect(text('Order ID,2nd\n1,a<b\n', 'csv', 'xml')).toBe(
      `<?xml version="1.0" encoding="UTF-8"?>
<rows>
  <row>
    <Order_ID>1</Order_ID>
    <_2nd>a&lt;b</_2nd>
  </row>
</rows>
`,
    )
  })
})

describe('from JSON', () => {
  it('spreads nested values over columns and keeps lists in one cell', () => {
    const json = `{"total": 2, "orders": [
      {"id": 9007199254740993, "to": {"name": "Ana", "zip": "01"}, "tags": ["a", 1]},
      {"id": 2, "gift": true, "to": {"name": null}}
    ]}`
    const { text: csv, rows } = convert(json, 'json', 'csv')
    expect(csv).toBe(
      'id,to.name,to.zip,tags,gift\n9007199254740993,Ana,01,"[""a"",1]",\n2,,,,true\n',
    )
    expect(rows).toEqual({ count: 2, name: 'orders' })
    expect(text(json, 'json', 'sql')).toContain(
      'INSERT INTO orders (id, to_name, to_zip, tags, gift) VALUES',
    )
  })

  it('keeps text that looks like a number as text', () => {
    expect(text('[{"a": "1", "b": 1}]', 'json', 'sql')).toContain("('1', 1)")
  })

  it('takes the outer list, not a longer one inside it', () => {
    const json = '{"a": [{"lines": [{"x": 1}, {"x": 2}, {"x": 3}]}]}'
    expect(convert(json, 'json', 'csv').rows).toEqual({ count: 1, name: 'a' })
  })

  it('reads one object, plain lists and lists of lists as rows', () => {
    expect(text('{"user": {"id": 1, "x": {"y": 2}}}', 'json', 'csv')).toBe(
      'id,x.y\n1,2\n',
    )
    expect(text('["a", "b"]', 'json', 'csv')).toBe('value\na\nb\n')
    expect(text('[[1, 2], [3]]', 'json', 'csv')).toBe(
      'column_1,column_2\n1,2\n3,\n',
    )
  })

  it('writes XML from attributes, text and lists', () => {
    const json =
      '{"order": {"@id": "a\\"1", "total": {"@cur": "CAD", "#text": "5"}, "tag": ["x", "y"], "none": null}}'
    expect(text(json, 'json', 'xml')).toBe(
      `<?xml version="1.0" encoding="UTF-8"?>
<order id="a&quot;1">
  <total cur="CAD">5</total>
  <tag>x</tag>
  <tag>y</tag>
  <none />
</order>
`,
    )
    expect(text('[1, 2]', 'json', 'xml')).toContain(
      '<root>\n  <item>1</item>\n  <item>2</item>\n</root>',
    )
  })

  it('keeps variables, unless the file has them off', () => {
    const json = '[{"id": {{id}}, "to": "<<name>>"}]'
    expect(text(json, 'json', 'sql')).toContain("({{id}}, '<<name>>')")
    expect(text(json, 'json', 'xml')).toContain('<to><<name>></to>')
    expect(
      convertDocument(json, 'json', 'csv', { name: 'x', vars: false }).ok,
    ).toBe(false)
  })
})

describe('from XML', () => {
  it('writes JSON with attributes, text and repeated tags', () => {
    expect(JSON.parse(text(XML, 'xml', 'json'))).toEqual({
      's:Envelope': {
        '@xmlns:s': 'urn:s',
        's:Body': {
          Order: [
            {
              '@id': '1',
              Total: { '@currency': 'CAD', '#text': '19.90' },
              Tag: ['a', 'b'],
            },
            {
              '@id': '2',
              Total: { '@currency': 'USD', '#text': '5' },
              Note: 'R&D',
            },
          ],
        },
      },
    })
  })

  it('finds the repeated tag and makes it the rows', () => {
    const { text: csv, rows } = convert(XML, 'xml', 'csv')
    expect(csv).toBe(
      'id,Total.currency,Total,Tag,Note\n1,CAD,19.90,"[""a"",""b""]",\n2,USD,5,,R&D\n',
    )
    expect(rows).toEqual({ count: 2, name: 'Order' })
    expect(text(XML, 'xml', 'sql')).toBe(
      `INSERT INTO "Order" (id, Total_currency, Total, Tag, Note) VALUES\n(1, 'CAD', 19.90, '["a","b"]', NULL),\n(2, 'USD', 5, NULL, 'R&D');\n`,
    )
  })

  it('reads nil as null and leaves out layout around text', () => {
    const xml = '<a><b xsi:nil="true"/><c>\n  x\n</c><d> y </d><e/></a>'
    expect(JSON.parse(text(xml, 'xml', 'json'))).toEqual({
      a: { b: null, c: 'x', d: ' y ', e: '' },
    })
  })
})

describe('every conversion', () => {
  const samples: Array<[DocLanguage, string]> = [
    ['csv', CSV],
    ['json', text(CSV, 'csv', 'json')],
    ['json', text(XML, 'xml', 'json')],
    ['xml', XML],
  ]
  const cases = samples.flatMap(([from, source]) =>
    convertTargets(from).map((to) => [from, to, source] as const),
  )

  it.each(cases)('%s to %s is laid out as Format leaves it', async (...c) => {
    const [from, to, source] = c
    const written = text(source, from, to)
    const formatted =
      to === 'md'
        ? await formatMarkdown(written)
        : formatDocument(written, to, { joinLines: true })
    expect(formatted).toMatchObject({ text: written })
  })

  it('comes back the same through another format', () => {
    const json = text(CSV, 'csv', 'json')
    const csv = text(json, 'json', 'csv')
    expect(text(csv, 'csv', 'json')).toBe(json)
    const data = text(XML, 'xml', 'json')
    expect(text(text(data, 'json', 'xml'), 'xml', 'json')).toBe(data)
  })

  it('keeps a row whose only cell is empty', () => {
    const csv = text('[{"a": "x"}, {"a": null}]', 'json', 'csv')
    expect(parseCsv(csv).rows).toHaveLength(2)
  })

  it('refuses files with errors, and those with nothing in them', () => {
    const broken = convertDocument('{"a": }', 'json', 'csv', { name: 'x' })
    expect(broken).toMatchObject({ ok: false, error: { from: 6 } })
    for (const from of ['csv', 'json', 'xml'] as const)
      for (const to of convertTargets(from))
        expect(convertDocument('', from, to, { name: 'x' })).toEqual({
          ok: false,
          error: undefined,
        })
    expect(convertDocument('[]', 'json', 'csv', { name: 'x' }).ok).toBe(false)
    expect(convertTargets('zpl')).toEqual([])
  })
})
