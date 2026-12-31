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
        '\t\tSELECT 1',
        '\t\tFROM z',
        '\t\tWHERE z.id = a.x',
        '\t)',
      ].join('\n'),
    )
  })

  it('keeps calls, short IN lists, CASE and BETWEEN on one line', () => {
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
      'INSERT INTO t DEFAULT VALUES;',
    )
    expect(
      formatSql('insert or replace into t (a) values (1), (2) returning a, b'),
    ).toBe('INSERT OR REPLACE INTO t (a) VALUES\n(1),\n(2)\nRETURNING a\n\t, b')
    expect(formatSql('insert into t (a, b) select a, b from u')).toBe(
      'INSERT INTO t (a, b)\nSELECT a\n\t, b\nFROM u',
    )
  })

  it('gives each value of a long IN list a line', () => {
    const codes = Array.from({ length: 9 }, (_, i) => `'ORDER-${i}'`)
    const list = codes.join(', ')
    const expected = [
      'DELETE FROM orders',
      'WHERE code IN (',
      `\t\t${codes.join(',\n\t\t')}`,
      '\t)',
      '\tAND parent NOT IN (',
      `\t\t${codes.join(',\n\t\t')}`,
      '\t)',
      '\tAND id IN (1, 2);',
    ].join('\n')
    expect(
      formatSql(
        `delete from orders where code in (${list}) and parent not in (${list}) and id in (1, 2);`,
      ),
    ).toBe(expected)
    expect(formatSql(expected)).toBe(expected)
  })

  it('lines up the end of a list or subquery with the condition after it', () => {
    const sql = [
      'SELECT a',
      'FROM t',
      'JOIN u ON u.id IN (',
      '\t\t1,',
      '\t\t2',
      '\t)',
      '\tAND u.a = 1',
      'WHERE (a IN (',
      '\t\t1,',
      '\t\t2',
      '\t) OR b = 2)',
      '\tAND c IN (',
      '\t\tSELECT c',
      '\t\tFROM v',
      '\t\tWHERE d IN (',
      '\t\t\t\t1,',
      '\t\t\t\t2',
      '\t\t\t)',
      '\t\t\tAND e = 3',
      '\t)',
      '\tOR f = 4',
    ].join('\n')
    expect(formatSql(sql)).toBe(sql)
  })

  it('keeps a list written over several lines that way, with its comments', () => {
    const sql = [
      'SELECT a',
      'FROM t',
      'WHERE a IN (',
      '\t\t1,',
      '\t\t2',
      '\t)',
      '\tAND b IN (',
      '\t\t1, -- one',
      '\t\t2 -- two',
      '\t)',
    ].join('\n')
    expect(formatSql(sql)).toBe(sql)
    expect(formatSql('select a from t where a in (1, -- one\n2)')).toBe(
      'SELECT a\nFROM t\nWHERE a IN (\n\t\t1, -- one\n\t\t2\n\t)',
    )
  })

  it('gives long INSERT columns, and the values of a single long row, a line each', () => {
    const columns = Array.from({ length: 8 }, (_, i) => `long_column_${i}`)
    const values = columns.map((name) => `'${name}'`)
    const head = `INSERT INTO t (\n\t${columns.join(',\n\t')}\n) VALUES`
    const one = `${head} (\n\t${values.join(',\n\t')}\n);`
    const row = `(${values.join(', ')})`
    const insert = `insert into t (${columns.join(', ')}) values`
    expect(formatSql(`${insert} ${row};`)).toBe(one)
    expect(formatSql(one)).toBe(one)

    const many = `${head}\n${row}, -- first\n${row};`
    expect(formatSql(`${insert} ${row}, -- first\n${row};`)).toBe(many)
    expect(formatSql(many)).toBe(many)
  })

  it('starts a line for what an INSERT does with rows already there', () => {
    expect(
      formatSql(
        'insert into t (a) values (1) on conflict (a) do update set b = 1, c = 2',
      ),
    ).toBe(
      'INSERT INTO t (a) VALUES\n(1)\nON CONFLICT (a) DO UPDATE\nSET b = 1\n\t, c = 2',
    )
    expect(
      formatSql(
        'insert ignore into t (a) values (1) on duplicate key update a = 1, b = 2',
      ),
    ).toBe(
      'INSERT IGNORE INTO t (a) VALUES\n(1)\nON DUPLICATE KEY UPDATE a = 1\n\t, b = 2',
    )
  })

  it('starts a line for the tables a DELETE is using', () => {
    expect(
      formatSql('delete from t using u, v where u.id = t.id and v.id = t.id'),
    ).toBe(
      'DELETE FROM t\nUSING u\n\t, v\nWHERE u.id = t.id\n\tAND v.id = t.id',
    )
    expect(formatSql('select a from t join u using (id)')).toBe(
      'SELECT a\nFROM t\nJOIN u USING (id)',
    )
  })

  it('gives the same text when run again', () => {
    const once = formatSql(
      'insert into t (a, b) values (1, 2), (3, 4); update t set a = 1, b = 2 where c = 3',
    )
    expect(formatSql(once)).toBe(once)
  })
})
