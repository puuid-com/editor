import { describe, expect, it } from 'vitest'

import * as t from './text-transforms'

describe('case', () => {
  it.each([
    ['order total', 'orderTotal', 'OrderTotal', 'order_total', 'order-total'],
    [
      'XMLHttpRequest',
      'xmlHttpRequest',
      'XmlHttpRequest',
      'xml_http_request',
      'xml-http-request',
    ],
    ['ORDER_ID', 'orderId', 'OrderId', 'order_id', 'order-id'],
    [
      'ship-to  address2',
      'shipToAddress2',
      'ShipToAddress2',
      'ship_to_address2',
      'ship-to-address2',
    ],
    [
      'customer’s name',
      'customersName',
      'CustomersName',
      'customers_name',
      'customers-name',
    ],
    ['Éric Noël', 'éricNoël', 'ÉricNoël', 'éric_noël', 'éric-noël'],
  ])('renames %s', (text, camel, pascal, snake, kebab) => {
    expect(t.camelCase(text)).toBe(camel)
    expect(t.pascalCase(text)).toBe(pascal)
    expect(t.snakeCase(text)).toBe(snake)
    expect(t.constantCase(text)).toBe(snake.toUpperCase())
    expect(t.kebabCase(text)).toBe(kebab)
  })

  it('keeps the punctuation and lines around names', () => {
    expect(t.camelCase("o.order_id, 'ship_date'\n\t_ref_no")).toBe(
      "o.orderId, 'shipDate'\n\t_refNo",
    )
  })

  it('writes titles, sentences and slugs', () => {
    expect(t.titleCase("the CUSTOMER's order")).toBe("The Customer's Order")
    expect(t.sentenceCase('HELLO THERE. how ARE you?\nfine')).toBe(
      'Hello there. How are you?\nFine',
    )
    expect(t.slug('L’été à Montréal!\nCœur (2026)')).toBe(
      'l-ete-a-montreal\ncoeur-2026',
    )
    expect(t.alternatingCase('so funny')).toBe('sO fUnNy')
    expect(t.removeAccents('Éà 한')).toBe('Ea 한')
  })
})

describe('lines', () => {
  it('sorts numbers by value', () => {
    expect(t.sortLines('b10\nb9\na')).toBe('a\nb9\nb10')
    expect(t.sortLinesDescending('b10\nb9\na')).toBe('b10\nb9\na')
  })

  it('cleans up, numbers and joins', () => {
    expect(t.uniqueLines('a\nb\na')).toBe('a\nb')
    expect(t.removeBlankLines('a\n  \n\nb')).toBe('a\nb')
    expect(t.trimLines('  a \n\tb')).toBe('a\nb')
    expect(t.reverseLines('a\nb')).toBe('b\na')
    expect(t.numberLines('a\nb')).toBe('1. a\n2. b')
    expect(t.joinLines(' a\n\nb ')).toBe('a b')
    expect(t.shuffleLines('a\nb\nc').split('\n').sort()).toEqual([
      'a',
      'b',
      'c',
    ])
  })
})

describe('lists', () => {
  const listItems = (text: string) => t.listRows(text).flat()

  it('quotes values for SQL, with a comma after all but the last', () => {
    expect(t.sqlList('A1\n  B2\n\nC3')).toBe("'A1',\n'B2',\n'C3'")
    expect(t.sqlList("O'Brien\nDoe, John")).toBe("'O''Brien',\n'Doe, John'")
  })

  it('keeps values on the lines they were on', () => {
    expect(t.sqlIn('A1\nB2')).toBe("IN (\n\t'A1',\n\t'B2'\n)")
    expect(t.commaList('A1\nB2')).toBe('A1,\nB2')
    expect(t.jsonArray('A1\nB2')).toBe('[\n\t"A1",\n\t"B2"\n]')
    expect(t.jsonArray("'A1', 'B2',\n'C3'")).toBe('[\n\t"A1", "B2",\n\t"C3"\n]')
    expect(t.joinLines(t.sqlIn('A1\nB2'))).toBe("IN ('A1', 'B2')")
    expect(t.sqlIn('A1, B2')).toBe("IN ('A1', 'B2')")
    expect(t.sqlList('12 34')).toBe("'12', '34'")
    expect(t.itemLines('A1, B2')).toBe('A1\nB2')
  })

  it('reads values off a single line', () => {
    expect(listItems('a, b;c\td')).toEqual(['a', 'b', 'c', 'd'])
    expect(listItems('12 34 56')).toEqual(['12', '34', '56'])
    expect(listItems('New York')).toEqual(['New York'])
    expect(listItems(`'Doe, John', "x;y"`)).toEqual(['Doe, John', 'x;y'])
  })

  it('reads back every list it writes', () => {
    const items = ["O'Brien", 'Doe, John', 'say "hi"', 'x']
    const lines = items.join('\n')
    for (const write of [t.sqlList, t.sqlIn, t.jsonArray, t.itemLines])
      expect(listItems(write(lines))).toEqual(items)
    expect(t.sqlList(t.sqlList(lines))).toBe(t.sqlList(lines))
    expect(t.commaList("IN ('1', '2')")).toBe('1, 2')
  })

  it('leaves text without values alone', () => {
    expect(t.sqlIn(' \n')).toBe(' \n')
  })
})

describe('duplicates', () => {
  it.each([
    ['one line', 'A1, B2, A1, C3, B2', 'A1, B2, C3'],
    ['other separators', 'a;b;a', 'a;b'],
    ['ids between spaces', '12 34 12', '12 34'],
    ['lines', 'a\nb\n\n  a\nc\n', 'a\nb\nc\n'],
    ['lines with commas', "'a',\n'b',\n'a'", "'a',\n'b'"],
    ['commas first', "'a'\n, 'b'\n, 'a'\n, 'c'", "'a'\n, 'b'\n, 'c'"],
    ['several a line', '1, 2, 3,\n2, 4,\n1', '1, 2, 3, 4'],
    ['brackets', '["a", "b", "a"]\n', '["a", "b"]\n'],
    ['objects', '[{"a": 1}, {"b": 1}, {"a": 1}]', '[{"a": 1}, {"b": 1}]'],
    ['commas in quotes', `'a, b', 'c, b', 'a, b'`, `'a, b', 'c, b'`],
    ['SQL prefixes', "N'a, b', N'c, b', N'a, b'", "N'a, b', N'c, b'"],
    ['apostrophes', "l'été, n'est, l'été, n'est", "l'été, n'est"],
    ['CSV rows', 'a,x,\nb,x,\na,x,\nc,x,1', 'a,x,\nb,x,\nc,x,1'],
    ['inserted rows', '(1, 1),\n(2, 1),\n(1, 1);', '(1, 1),\n(2, 1);'],
    ['variables', '{{a}}, {{b}}, {{a}}', '{{a}}, {{b}}'],
  ])('keeps the first of each value: %s', (_, before, after) => {
    expect(t.removeDuplicates(before)).toBe(after)
    expect(t.removeDuplicates(after)).toBe(after)
  })

  it('only looks at the IN lists of a query, each on its own', () => {
    expect(
      t.removeDuplicates(
        "SELECT a, b, a\nFROM t\nWHERE a IN (\n\t1,\n\t2,\n\t1\n)\n\tAND b NOT IN ('1', '(', '1', ')') -- in (3, 3)\n\tAND (c, d) IN ((1, 1), (1, 2), (1, 1))",
      ),
    ).toBe(
      "SELECT a, b, a\nFROM t\nWHERE a IN (\n\t1,\n\t2\n)\n\tAND b NOT IN ('1', '(', ')') -- in (3, 3)\n\tAND (c, d) IN ((1, 1), (1, 2))",
    )
    expect(
      t.removeDuplicates('x in (select a, a from t where b in (1, 1))'),
    ).toBe('x in (select a, a from t where b in (1))')
  })

  it('leaves code and commented lists alone', () => {
    for (const text of [
      '<a>\n<b>1</b>\n<b>1</b>\n</a>',
      '{\n"a": [1, 1],\n"b": [1, 1]\n}',
      'select a, b, a from t',
      '-- both\nupdate t\nset a = 1;\nupdate t\nset a = 1;',
      'insert into t (a, b) values\n(1, 1),\n(1, 1)',
      'select a from t where a in (1, -- x, y\n2, -- x, y\n1)',
      'a, b), a',
    ])
      expect(t.removeDuplicates(text)).toBeNull()
  })
})

describe('encoding', () => {
  it('round-trips', () => {
    const text = 'Noël & <b>"x"</b>\n\t100%'
    expect(t.decodeUrl(t.encodeUrl(text)!)).toBe(text)
    expect(t.unescapeXml(t.escapeXml(text))).toBe(text)
    expect(t.unescapeJson(t.escapeJson(text))).toBe(text)
    expect(t.decodeBase64('Tm/Dq2w=')).toBe('Noël')
    expect(t.decodeBase64('Tm_Dq2w')).toBe('Noël')
  })

  it('refuses what it cannot decode', () => {
    expect(t.decodeBase64('not base64!')).toBeNull()
    expect(t.decodeUrl('100%')).toBeNull()
    expect(t.unescapeJson('\\x')).toBeNull()
  })
})
