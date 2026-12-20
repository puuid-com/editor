import { describe, expect, it } from 'vitest'

import { formatSql } from './format'

describe('formatSql', () => {
  it('puts clauses on their own lines with leading commas and conditions', () => {
    expect(
      formatSql(
        'select col, col2 from table1 as t1 inner join table2 as t2 on t2.id = t1.id where t1.col1 = some and t2.col1 = some1 order by col desc',
      ),
    ).toBe(
      [
        'SELECT col',
        '\t, col2',
        'FROM table1 AS t1',
        'INNER JOIN table2 AS t2 ON t2.id = t1.id',
        'WHERE t1.col1 = some',
        '\tAND t2.col1 = some1',
        'ORDER BY col DESC',
      ].join('\n'),
    )
  })

  it('indents subqueries and CTEs one level', () => {
    expect(
      formatSql(
        'with a as (select x from t) select * from a where exists (select 1 from z where z.id = a.x)',
      ),
    ).toBe(
      [
        'WITH a AS (',
        '\tSELECT x',
        '\tFROM t',
        ')',
        'SELECT *',
        'FROM a',
        'WHERE EXISTS (',
        '\tSELECT 1',
        '\tFROM z',
        '\tWHERE z.id = a.x',
        ')',
      ].join('\n'),
    )
  })

  it('keeps calls, IN lists, CASE and BETWEEN on one line', () => {
    expect(
      formatSql(
        "select count(*), case when a > 1 and b < 2 then 'x' else -1 end from t where d between 1 and 5 and e in (1, 2)",
      ),
    ).toBe(
      [
        'SELECT count(*)',
        "\t, CASE WHEN a > 1 AND b < 2 THEN 'x' ELSE -1 END",
        'FROM t',
        'WHERE d BETWEEN 1 AND 5',
        '\tAND e IN (1, 2)',
      ].join('\n'),
    )
  })

  it('keeps strings, comments and qualified names as written', () => {
    expect(
      formatSql("-- note\nselect t.end, 'and, or' from t -- trailing"),
    ).toBe(
      ['-- note', 'SELECT t.end', "\t, 'and, or'", 'FROM t -- trailing'].join(
        '\n',
      ),
    )
  })

  it('separates statements with a blank line', () => {
    expect(formatSql('delete from t where id = 1; select 1;')).toBe(
      'DELETE FROM t\nWHERE id = 1;\n\nSELECT 1;',
    )
  })

  it('preserves doubled delimiters inside quoted identifiers', () => {
    const identifiers = ['"a""from"', '`a``from`', '[a]]from]']
    for (const identifier of identifiers) {
      const expected = `SELECT ${identifier}\nFROM t`
      expect(formatSql(`select ${identifier} from t`)).toBe(expected)
      expect(formatSql(expected)).toBe(expected)
    }
  })

  it('preserves escaped quotes and backslashes inside PostgreSQL escape strings', () => {
    const strings = [
      String.raw`E'it\'s from here'`,
      String.raw`e'\\'`,
      "'it''s from here'",
    ]
    for (const literal of strings) {
      const expected = `SELECT ${literal}\nFROM t`
      expect(formatSql(`select ${literal} from t`)).toBe(expected)
      expect(formatSql(expected)).toBe(expected)
    }
  })

  it('keeps variables whole, as the values they stand for', () => {
    const sql =
      "select a, {{col}} from t where id = <<id>> and x = ${x} and y = {{$randomInt}} and s = '${s}'"
    const expected = [
      'SELECT a',
      '\t, {{col}}',
      'FROM t',
      'WHERE id = <<id>>',
      '\tAND x = ${x}',
      '\tAND y = {{$randomInt}}',
      "\tAND s = '${s}'",
    ].join('\n')
    expect(formatSql(sql)).toBe(expected)
    expect(formatSql(expected)).toBe(expected)
  })

  it('reads variable brackets as written when variables are off', () => {
    expect(formatSql('select a from t where id = <<id>>', '\t', false)).toBe(
      'SELECT a\nFROM t\nWHERE id = << id >>',
    )
  })

  it('gives each column and inserted row a line, comma last', () => {
    const expected = `BEGIN TRANSACTION;

CREATE TABLE purchases (
\tpurchase_id INTEGER PRIMARY KEY,
\tprice DECIMAL(10, 2) NOT NULL,
\tFOREIGN KEY (customer_id) REFERENCES customers(customer_id)
);

INSERT INTO purchases (purchase_id, price) VALUES
(101, 129.99),
(102, 34.50);

COMMIT;
`
    expect(formatSql(expected)).toBe(expected)
    expect(formatSql(expected.replace(/\s+/g, ' ').trim() + '\n')).toBe(
      expected,
    )
  })

  it('opens the column list of any CREATE TABLE, and nothing else', () => {
    expect(
      formatSql(
        'create temp table if not exists "t"(a int, b int) partition by range (a, b)',
      ),
    ).toBe(
      'CREATE temp TABLE if NOT EXISTS "t" (\n\ta int,\n\tb int\n) PARTITION BY range (a, b)',
    )
    expect(formatSql('create table t as select f(a, b) from u')).toBe(
      'CREATE TABLE t AS\nSELECT f(a, b)\nFROM u',
    )
    expect(formatSql('create index i on t (a, b)')).toBe(
      'CREATE INDEX i ON t (a, b)',
    )
  })

  it('keeps comments beside the column or row they describe', () => {
    const sql = [
      'CREATE TABLE t ( -- table',
      '\ta int, -- first',
      '\t-- above',
      '\tb int, /* second */',
      '\tc int -- last',
      ');',
      '',
      'INSERT INTO t (a) VALUES',
      '(1), -- one',
      '-- above',
      '(2);',
    ].join('\n')
    expect(formatSql(sql)).toBe(sql)
  })

  it('handles the other ways to insert', () => {
    expect(formatSql('insert into t default values;')).toBe(
      'INSERT INTO t default VALUES;',
    )
    expect(
      formatSql('insert or replace into t (a) values (1), (2) returning a, b'),
    ).toBe('INSERT OR replace INTO t (a) VALUES\n(1),\n(2)\nRETURNING a\n\t, b')
    expect(formatSql('insert into t (a, b) select a, b from u')).toBe(
      'INSERT INTO t (a, b)\nSELECT a\n\t, b\nFROM u',
    )
  })

  it('gives the same text when run again', () => {
    const once = formatSql(
      'insert into t (a, b) values (1, 2), (3, 4); update t set a = 1, b = 2 where c = 3',
    )
    expect(formatSql(once)).toBe(once)
  })
})
