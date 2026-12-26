// Builds the site and saves its pages as static files in src-tauri/ui/, which
// Tauri puts inside the macOS and Windows app. The site renders its pages in a
// Cloudflare Worker, so this asks a local preview of it for each one.
import { spawn } from 'node:child_process'
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'

const root = join(import.meta.dirname, '../..')
const out = join(root, 'src-tauri/ui')
const port = 4187
const origin = `http://localhost:${port}`

/** Files only the website needs. */
const skipped = new Set(['_headers', '.assetsignore', 'sw.js', 'og.png'])

async function run(...command: Array<string>) {
  const code = await Bun.spawn(command, {
    cwd: root,
    stdout: 'inherit',
    stderr: 'inherit',
  }).exited
  if (code) throw new Error(`${command.join(' ')} failed`)
}

async function get(path: string) {
  const response = await fetch(origin + path, { redirect: 'error' })
  if (!response.ok) throw new Error(`${path} answered ${response.status}`)
  return response.text()
}

async function untilReady(failed: () => boolean) {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (failed())
      throw new Error(`The preview stopped. Is port ${port} in use?`)
    try {
      return await get('/site.webmanifest')
    } catch {
      await Bun.sleep(250)
    }
  }
  throw new Error('The preview of the site did not start.')
}

await run('bun', 'run', 'build')

rmSync(out, { recursive: true, force: true })
cpSync(join(root, 'dist/client'), out, {
  recursive: true,
  filter: (path) => !skipped.has(basename(path)),
})

// Its own process group, so stopping it also stops what it started.
const preview = spawn(
  'bun',
  ['run', 'preview', '--port', String(port), '--strictPort'],
  { cwd: root, stdio: 'ignore', detached: true },
)
try {
  const manifest = await untilReady(() => preview.exitCode !== null)
  writeFileSync(join(out, 'site.webmanifest'), manifest)
  const sitemap = await get('/sitemap.xml')
  const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    ([, address]) => new URL(address).pathname,
  )
  if (!pages.includes('/')) throw new Error('The sitemap lists no pages.')
  const save = async (page: string) => {
    // The site's nonce belongs to one response. Tauri adds its own.
    const html = (await get(page)).replaceAll(/(<[^>]*?) nonce="[^"]*"/g, '$1')
    const file = join(out, page, 'index.html')
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, html)
  }
  await Promise.all(pages.map(save))
  console.log(`Saved ${pages.length} pages in src-tauri/ui/`)
} finally {
  if (preview.pid && preview.exitCode === null) process.kill(-preview.pid)
}
