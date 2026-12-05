// Workspace conventions every puuid.com repo shares, as tests. This file is
// identical in each repo: edit it in repos/template, then copy it over
// (`bun scripts/check.ts` in the workspace root reports copies that drift).
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import { site } from '#/site'

const read = (path: string) => readFileSync(path, 'utf8')
const json = <T>(path: string) => JSON.parse(read(path)) as T
const pkg = json<{ name: string }>('package.json')

describe('agent instructions', () => {
  it('live in the workspace AGENTS.md only, not in this repo', () => {
    const files = execFileSync(
      'git',
      ['ls-files', '--cached', '--others', '--exclude-standard'],
      { encoding: 'utf8' },
    ).split('\n')
    const agentFile =
      /(^|\/)(AGENTS|CLAUDE|GEMINI)(\.local)?\.md$|(^|\/)\.(cursorrules|windsurfrules|clinerules)$|^\.(cursor|codex|agents|windsurf)\/|^\.claude\/(?!launch\.json$)|^\.github\/(copilot-instructions\.md|instructions\/|prompts\/)|(^|\/)SKILL\.md$/
    expect(files.filter((file) => agentFile.test(file))).toEqual([])
  })
})

describe('messages', () => {
  const { baseLocale, locales } = json<{
    baseLocale: string
    locales: Array<string>
  }>('project.inlang/settings.json')
  const messages = Object.fromEntries(
    locales.map((locale) => [
      locale,
      json<Record<string, unknown>>(`messages/${locale}.json`),
    ]),
  )
  const keys = (locale: string) =>
    Object.keys(messages[locale])
      .filter((key) => key !== '$schema')
      .sort()
  const placeholders = (value: unknown) =>
    [...JSON.stringify(value).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()
  const others = locales.filter((locale) => locale !== baseLocale)

  it.each(others)('%s has every message, and nothing more', (locale) => {
    expect(keys(locale)).toEqual(keys(baseLocale))
  })

  it.each(others)('%s uses the same placeholders', (locale) => {
    for (const key of keys(baseLocale)) {
      expect(placeholders(messages[locale][key]), key).toEqual(
        placeholders(messages[baseLocale][key]),
      )
    }
  })

  it.each(locales)('%s has no empty messages', (locale) => {
    const empty = keys(locale).filter((key) => messages[locale][key] === '')
    expect(empty).toEqual([])
  })
})

describe('CHANGELOG.md', () => {
  const heading = /^## \[(\d+)\.(\d+)\.(\d+)\] - (\d{4}-\d{2}-\d{2})$/
  const lines = read('CHANGELOG.md').split('\n')
  const releases = lines.flatMap((line, index) => {
    const match = heading.exec(line)
    if (!match) return []
    const end = lines.findIndex((l, i) => i > index && l.startsWith('## '))
    return [
      {
        line,
        version: match.slice(1, 4).map(Number),
        date: match[4],
        notes: lines.slice(index + 1, end === -1 ? undefined : end),
      },
    ]
  })

  it('titles every release `## [x.y.z] - YYYY-MM-DD`', () => {
    const malformed = lines.filter(
      (line) => line.startsWith('## ') && !heading.test(line),
    )
    expect(malformed).toEqual([])
  })

  it('lists releases newest first, on real dates', () => {
    releases.forEach((release, i) => {
      expect(
        new Date(`${release.date}T00:00:00Z`).toISOString().slice(0, 10),
        release.line,
      ).toBe(release.date)
      const older = releases[i + 1] as (typeof releases)[number] | undefined
      if (!older) return
      const [a, b] = [release.version, older.version]
      const newer = a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
      expect(
        newer,
        `${release.line} comes before ${older.line}`,
      ).toBeGreaterThan(0)
      expect(release.date >= older.date, release.line).toBe(true)
    })
  })

  it('sorts notes under Added, Changed and Fixed, each with bullets', () => {
    for (const { line, notes } of releases) {
      const sections = notes.filter((l) => l.startsWith('#'))
      expect(sections.length, `${line} has no section`).toBeGreaterThan(0)
      for (const section of sections) {
        expect(['### Added', '### Changed', '### Fixed'], line).toContain(
          section,
        )
      }
      expect(new Set(sections).size, `${line} repeats a section`).toBe(
        sections.length,
      )
      const start = notes.indexOf(sections[0])
      const chunks = notes
        .slice(start)
        .join('\n')
        .split(/^### .*$/m)
        .slice(1)
      for (const chunk of chunks) {
        expect(chunk, `${line} has an empty section`).toMatch(/^- \S/m)
      }
    }
  })
})

describe('domain', () => {
  const { config } = ts.parseConfigFileTextToJson(
    'wrangler.jsonc',
    read('wrangler.jsonc'),
  ) as {
    config: { routes?: Array<{ pattern: string; custom_domain?: boolean }> }
  }
  const host = new URL(site.url).host

  it('serves the site at <repo>.puuid.com, its canonical URL', () => {
    // The template itself has no domain until `bun run init --url`.
    if (host.startsWith('localhost')) return
    const canonical =
      pkg.name === 'puuid' ? 'puuid.com' : `${pkg.name}.puuid.com`
    expect(site.url, 'site.url in src/site.ts').toBe(`https://${canonical}`)
    expect(
      config.routes?.some((r) => r.pattern === canonical && r.custom_domain),
      `wrangler.jsonc needs "routes": [{ "pattern": "${canonical}", "custom_domain": true }]; keep any older domain on the Worker, redirecting to it in src/server.ts`,
    ).toBe(true)
  })
})

/** Page routes, read from the source so no route code runs. */
function pageRoutes(dir = 'src/routes'): Array<{
  file: string
  path: string
  head?: ts.Node
}> {
  return readdirSync(dir).flatMap((name) => {
    const file = join(dir, name)
    if (statSync(file).isDirectory()) return pageRoutes(file)
    if (!/\.tsx?$/.test(name) || name.startsWith('__root')) return []
    const source = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest)
    let found: ReturnType<typeof pageRoutes> = []
    const visit = (node: ts.Node) => {
      if (
        ts.isCallExpression(node) &&
        ts.isCallExpression(node.expression) &&
        ts.isIdentifier(node.expression.expression) &&
        node.expression.expression.text === 'createFileRoute'
      ) {
        const [id] = node.expression.arguments
        const [options] = node.arguments
        if (!ts.isStringLiteral(id) || !ts.isObjectLiteralExpression(options))
          return
        const prop = (key: string) =>
          options.properties.find(
            (p) => p.name && ts.isIdentifier(p.name) && p.name.text === key,
          )
        const segments = id.text.split('/').filter(Boolean)
        // Layouts (`_site`) and server-only routes (`api/…`) aren't pages.
        if (!prop('component') || segments.at(-1)?.startsWith('_')) return
        const path = `/${segments.filter((s) => !s.startsWith('_')).join('/')}`
        found = [{ file, path, head: prop('head') }]
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
    return found
  })
}

/** The object passed to `seo()` in a route's `head`, if any. */
function seoOptions(head: ts.Node | undefined) {
  let options: ts.ObjectLiteralExpression | undefined
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'seo'
    ) {
      const [arg] = node.arguments
      if (ts.isObjectLiteralExpression(arg)) options = arg
    }
    ts.forEachChild(node, visit)
  }
  if (head) visit(head)
  const get = (key: string) => {
    const p = options?.properties.find(
      (prop) =>
        prop.name && ts.isIdentifier(prop.name) && prop.name.text === key,
    )
    return p && ts.isPropertyAssignment(p) ? p.initializer : undefined
  }
  return options && { get }
}

describe('routes', () => {
  const routes = pageRoutes()

  it('include the public /changelog page', () => {
    expect(routes.map((r) => r.path)).toContain('/changelog')
  })

  // Sites without the template's seo() helper predate this check.
  describe.skipIf(!existsSync('src/lib/seo.ts'))('head', () => {
    const sitemapPaths = Reflect.get(site, 'sitemapPaths') as
      ReadonlyArray<string> | undefined

    it.each(routes)('$path sets head: () => seo({ title, path })', (route) => {
      const options = seoOptions(route.head)
      expect(
        options,
        `${route.file}: head: () => seo({ title, path })`,
      ).toBeTruthy()
      if (route.path !== '/') {
        expect(
          options?.get('title'),
          `${route.file}: seo() needs a title`,
        ).toBeTruthy()
      }
      if (route.path.includes('$')) return
      const path = options?.get('path')
      expect(
        path && ts.isStringLiteral(path) ? path.text : undefined,
        `${route.file}: seo({ path: '${route.path}' })`,
      ).toBe(route.path)
    })

    it('list every public page in site.sitemapPaths, and only those', () => {
      const indexed = routes
        .filter((route) => !route.path.includes('$'))
        .filter(
          (route) =>
            seoOptions(route.head)?.get('noindex')?.kind !==
            ts.SyntaxKind.TrueKeyword,
        )
        .map((route) => route.path)
      expect([...(sitemapPaths ?? [])].sort()).toEqual(indexed.sort())
    })
  })
})
