// What the scripts that build and publish the app share.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { $ } from 'bun'
import { version } from '../../package.json'

export { version }
export const root = join(import.meta.dirname, '../..')
/** What a release offers for download, on its way to GitHub. */
export const installers = join(root, 'src-tauri/installers')
export const repo = 'puuid-com/editor'
export const tag = `v${version}`

interface Release {
  isDraft: boolean
  body: string
  assets: Array<{ name: string }>
}

/** The release on GitHub with this tag, a draft too, or null without one. */
export async function findRelease(name: string) {
  const found =
    await $`gh release view ${name} -R ${repo} --json isDraft,body,assets`
      .quiet()
      .nothrow()
  if (found.exitCode === 0) return found.json() as Release
  const error = found.stderr.toString()
  if (error.includes('release not found')) return null
  throw new Error(`Could not look for ${name} on GitHub: ${error}`)
}

/** What CHANGELOG.md says about this version, without its heading. */
export function releaseNotes() {
  const entry = readFileSync(join(root, 'CHANGELOG.md'), 'utf8')
    .split(/^## /m)
    .find((section) => section.startsWith(`[${version}]`))
  const notes = entry?.slice(entry.indexOf('\n')).trim()
  if (!notes) throw new Error(`CHANGELOG.md has no entry for ${version}`)
  return notes
}
