// Builds the site and the macOS app, and uploads the app to a draft release on
// GitHub: `bun run app:mac`. It's part of `bun run deploy`, so every push to
// main runs it on this Mac. The commit isn't on GitHub yet by then, so the app
// workflow publishes the draft right after the push.
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { $ } from 'bun'
import { findRelease, installers, repo, root, tag, version } from './release'

const key = join(homedir(), '.tauri/puuid-editor.key')
if (!existsSync(key))
  throw new Error(`The key that signs updates is missing: ${key}`)

$.cwd(root)
await $`bun run app:ui`

const release = await findRelease(tag)
if (release && !release.isDraft) {
  console.log(`${tag} of the app is already published, so it stays as it is.`)
  process.exit()
}

// CI keeps the disk image from opening a Finder window to lay itself out.
await $`bun run tauri build --config src-tauri/release.conf.json --target universal-apple-darwin --bundles app,dmg`.env(
  {
    ...process.env,
    CI: 'true',
    TAURI_SIGNING_PRIVATE_KEY: key,
    TAURI_SIGNING_PRIVATE_KEY_PASSWORD: '',
  },
)

const target = process.env.CARGO_TARGET_DIR ?? join(root, 'src-tauri/target')
const bundle = join(target, 'universal-apple-darwin/release/bundle')
const app = join(bundle, 'macos/Editor.app')
await $`codesign --verify --deep --strict ${app}`

rmSync(installers, { recursive: true, force: true })
mkdirSync(installers)
const name = `Editor_${version}_universal`
await $`cp ${bundle}/dmg/${name}.dmg ${installers}`
await $`cp ${app}.tar.gz ${installers}/${name}.app.tar.gz`
await $`cp ${app}.tar.gz.sig ${installers}/${name}.app.tar.gz.sig`

// The notes hold the commit until the release is published, so the workflow
// never publishes what an aborted push left behind.
const commit = (await $`git rev-parse HEAD`.text()).trim()
if (!release)
  await $`gh release create ${tag} -R ${repo} --draft --title ${`Editor ${version}`} --notes ${commit}`
await $`gh release upload ${tag} ${installers}/${name}.dmg ${installers}/${name}.app.tar.gz ${installers}/${name}.app.tar.gz.sig -R ${repo} --clobber`
await $`gh release edit ${tag} -R ${repo} --notes ${commit}`
console.log(`Uploaded the macOS app of ${tag}`)
