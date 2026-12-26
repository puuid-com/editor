// Publishes the release build-mac.ts drafted, with what src-tauri/installers/
// holds added to it, then tells installed apps about it. They all read
// latest.json from the release tagged `updates`, whose address never changes.
// The workflow runs this for the macOS app, then again with the Windows one.
//
//   bun scripts/app/publish.ts <commit>
import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { $ } from 'bun'
import {
  findRelease,
  installers,
  releaseNotes,
  repo,
  tag,
  version,
} from './release'

const [commit] = process.argv.slice(2)
if (!commit) throw new Error('Which commit is being released?')

const notes = releaseNotes()
const draft = await findRelease(tag)
if (!draft)
  throw new Error(`${tag} has no macOS app. Push main from a Mac to build it.`)
if (draft.isDraft) {
  if (draft.body.trim() !== commit)
    throw new Error(`The macOS app of ${tag} is from commit ${draft.body}`)
  // A prerelease until the downloads are signed. See the README.
  await $`gh release edit ${tag} -R ${repo} --draft=false --prerelease --target ${commit} --notes ${notes}`
}

if (existsSync(installers)) {
  const files = readdirSync(installers).map((file) => join(installers, file))
  await $`gh release upload ${tag} ${files} -R ${repo} --clobber`
}

const names = (await findRelease(tag))?.assets.map(({ name }) => name) ?? []

/** The download with this ending, which the updater checks against `.sig`. */
async function update(ending: string) {
  const name = names.find((file) => file.endsWith(ending))
  if (!name) return undefined
  return {
    url: `https://github.com/${repo}/releases/download/${tag}/${name}`,
    signature:
      await $`gh release download ${tag} -R ${repo} --pattern ${`${name}.sig`} --output -`.text(),
  }
}

const mac = await update('.app.tar.gz')
const latest = {
  version,
  notes,
  pub_date: new Date().toISOString(),
  // Windows is left out until its app is there, and offers nothing until then.
  platforms: {
    'darwin-aarch64': mac,
    'darwin-x86_64': mac,
    'windows-x86_64': await update('-setup.exe'),
  },
}

const manifest = join(tmpdir(), 'latest.json')
writeFileSync(manifest, JSON.stringify(latest, null, 2))
await $`gh release upload updates ${manifest} -R ${repo} --clobber`
console.log(
  `Published ${tag} for ${latest.platforms['windows-x86_64'] ? 'macOS and Windows' : 'macOS'}`,
)
