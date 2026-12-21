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
