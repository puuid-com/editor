// Packages the Windows app for the Microsoft Store, from the program `tauri
// build` just made. Runs on Windows, with the tools of its SDK. The package
// isn't signed: the Store does that, and nothing else installs it.
//
//   bun scripts/app/build-msix.ts
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { $ } from 'bun'
import sharp from 'sharp'
import { root, version } from './release'

const kits = 'C:/Program Files (x86)/Windows Kits/10/bin'
const sdk = readdirSync(kits)
  .filter((name) => /^10\.[\d.]+$/.test(name))
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  .at(-1)
if (!sdk) throw new Error(`No Windows SDK in ${kits}`)
const tool = (name: string) => join(kits, sdk, 'x64', `${name}.exe`)

const release = join(root, 'src-tauri/target/release')
const store = join(release, 'store')
const layout = join(store, 'layout')
const assets = join(layout, 'assets')
rmSync(store, { recursive: true, force: true })
mkdirSync(assets, { recursive: true })
copyFileSync(join(release, 'editor-app.exe'), join(layout, 'editor-app.exe'))

const manifest = readFileSync(
  join(root, 'src-tauri/store/AppxManifest.xml'),
  'utf8',
)
// The Store keeps the last number for itself, so it has to be 0.
const numbered = manifest.replace('"0.0.0.0"', `"${version}.0"`)
if (numbered === manifest) throw new Error('The manifest has no version.')
writeFileSync(join(layout, 'AppxManifest.xml'), numbered)

const svg = readFileSync(join(root, 'public/favicon.svg'))
/** The icon at `size` in the middle of a transparent square of `canvas`. */
async function icon(name: string, canvas: number, size = canvas) {
  const logo = await sharp(svg, { density: (72 * size) / 32 })
    .resize(size, size)
    .png()
    .toBuffer()
  await sharp({
    create: {
      width: canvas,
      height: canvas,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: logo }])
    .png()
    .toFile(join(assets, `${name}.png`))
}

await Promise.all([
  ...[100, 200, 400].flatMap((scale) => [
    icon(`StoreLogo.scale-${scale}`, (50 * scale) / 100),
    icon(`Square44x44Logo.scale-${scale}`, (44 * scale) / 100),
    icon(
      `Square150x150Logo.scale-${scale}`,
      (150 * scale) / 100,
      (72 * scale) / 100,
    ),
  ]),
  // Without these, the taskbar shows the icon small on a coloured square.
  ...[16, 24, 32, 48, 256].flatMap((size) =>
    ['', '_altform-unplated', '_altform-lightunplated'].map((form) =>
      icon(`Square44x44Logo.targetsize-${size}${form}`, size),
    ),
  ),
])

// The index Windows picks an icon's size from.
const config = join(store, 'priconfig.xml')
await $`${tool('makepri')} createconfig /cf ${config} /dq en-US /o`.quiet()
// Left in, this splits the index into packages by language and scale.
writeFileSync(
  config,
  readFileSync(config, 'utf8').replace(/<packaging>[\s\S]*?<\/packaging>/, ''),
)
await $`${tool('makepri')} new /pr ${layout} /cf ${config} /mn ${join(layout, 'AppxManifest.xml')} /of ${join(layout, 'resources.pri')} /o`.quiet()

const msix = join(store, `Editor_${version}_x64.msix`)
await $`${tool('makeappx')} pack /d ${layout} /p ${msix} /o`
console.log(`Packaged ${msix}`)
