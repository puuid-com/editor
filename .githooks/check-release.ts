// Run by .githooks/pre-push with the remote and local SHAs of main: every
// commit being pushed must be a release. Identical in every puuid.com repo.
import { execFileSync } from 'node:child_process'

const [remote = '', local = 'HEAD'] = process.argv.slice(2)
const git = (...args: Array<string>) =>
  execFileSync('git', args, { encoding: 'utf8' }).trim()
const read = (rev: string, path: string) => {
  try {
    return git('show', `${rev}:${path}`)
  } catch {
    return ''
  }
}
const versionAt = (rev: string) =>
  (JSON.parse(read(rev, 'package.json') || '{}') as { version?: string })
    .version ?? ''

/** The versions one patch, minor or major step above `from`. */
function nextVersions(from: string) {
  const [major, minor, patch] = from.split('.').map(Number)
  return {
    patch: `${major}.${minor}.${patch + 1}`,
    minor: `${major}.${minor + 1}.0`,
    major: `${major + 1}.0.0`,
  }
}

const range = /^0+$/.test(remote)
  ? [local, '--not', '--remotes']
  : [`${remote}..${local}`]
const commits = git('rev-list', '--reverse', '--no-merges', ...range)
  .split('\n')
  .filter(Boolean)

const problems: Array<string> = []
for (const commit of commits) {
  const label = `${commit.slice(0, 7)} "${git('log', '-1', '--format=%s', commit)}"`
  const problem = (text: string) => problems.push(`${label}: ${text}`)
  const version = versionAt(commit)
  const before = versionAt(`${commit}^`)
  const steps = nextVersions(before)
  // A new site's only earlier commit is its copy of the template, with the
  // template's version. Its first release starts over at 0.1.0.
  const starts =
    version === '0.1.0' &&
    before !== '' &&
    before !== version &&
    git('rev-list', '--count', `${commit}^`) === '1'
  const step = starts
    ? 'minor'
    : (Object.keys(steps) as Array<keyof typeof steps>).find(
        (kind) => steps[kind] === version,
      )
  if (!step) {
    problem(
      `version ${before} -> ${version}; bump it one step (patch ${steps.patch}, minor ${steps.minor} or major ${steps.major}).`,
    )
  }

  const changelog = read(commit, 'CHANGELOG.md')
  const [, heading = '', notes = ''] =
    /^(## .*)\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(changelog) ?? []
  const day = git('log', '-1', '--format=%ad', '--date=short', commit)
  if (heading !== `## [${version}] - ${day}`) {
    problem(
      `the newest CHANGELOG.md heading is "${heading}"; expected "## [${version}] - ${day}".`,
    )
  }
  const sections = [...notes.matchAll(/^### (.+)$/gm)].map((m) => m[1])
  for (const bullet of notes.match(/^- .*$/gm) ?? []) {
    if (bullet.length > 200) {
      problem(
        `this CHANGELOG.md bullet is ${bullet.length} characters; keep it under 200 by leading with what people can do now: "${bullet.slice(0, 60)}…"`,
      )
    }
    if (/\bsrc\/|`[^`]*\.(?:tsx?|jsx?|css|json)`/.test(bullet)) {
      problem(
        `CHANGELOG.md is for the people using the site; drop the file names from "${bullet.slice(0, 60)}…"`,
      )
    }
  }

  // A release people can see gets a picture on the changelog page.
  const message = git('log', '-1', '--format=%B', commit)
  const files = git('diff-tree', '--no-commit-id', '--name-only', '-r', commit)
    .split('\n')
    .filter((f) => /^(src|messages|public)\//.test(f))
    .filter((f) => !/\.test\.tsx?$|^src\/test\//.test(f))
  const previews = read(commit, 'src/components/changelog/previews.tsx')
  const keyAt = previews.indexOf(`'${version}':`)
  const rest = previews.slice(keyAt + 1)
  const next = rest.search(/\n {2}'\d+\.\d+\.\d+':|\n\}/)
  const preview =
    keyAt === -1 ? '' : rest.slice(0, next === -1 ? undefined : next)
  if (files.length && !preview && !/^No-Preview: \S/m.test(message)) {
    problem(
      `it changes ${files.slice(0, 3).join(', ')}${files.length > 3 ? '…' : ''}: add a picture for '${version}' in src/components/changelog/previews.tsx, or say why there's nothing to see in a "No-Preview: <reason>" commit trailer.`,
    )
  }
  const onlyAdded = sections.length > 0 && sections.every((s) => s === 'Added')
  const noneAdded = sections.length > 0 && !sections.includes('Added')
  if (preview && onlyAdded && preview.includes('<BeforeAfter')) {
    problem(
      `'${version}' only adds something: picture it with a single <Shot>, not <BeforeAfter>.`,
    )
  }
  if (preview && noneAdded && !preview.includes('<BeforeAfter')) {
    problem(
      `'${version}' changes or fixes something: picture it with <BeforeAfter before={…} after={…} />.`,
    )
  }
  if (step === 'patch' && sections.includes('Added')) {
    problem('"### Added" means a new feature: bump the minor version.')
  }
  if (
    step === 'minor' &&
    !sections.includes('Added') &&
    !sections.includes('Changed')
  ) {
    problem(
      'a minor release adds or changes something: use "### Added" or "### Changed", or bump the patch version.',
    )
  }
}

if (problems.length) {
  console.error(
    'Every commit pushed to main is a release: one version step in package.json',
  )
  console.error('and a CHANGELOG.md entry for it, dated the day of the commit.')
  for (const text of problems) console.error(`  - ${text}`)
  process.exit(1)
}
