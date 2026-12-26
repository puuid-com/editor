import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const read = (path: string) => readFileSync(path, 'utf8')

it('lets the macOS and Windows app load what the website can', () => {
  const site = Object.fromEntries(
    [
      ...read('src/router.tsx').matchAll(
        /["'`]([a-z]+-(?:src|uri|action)) (.*)["'`],$/gm,
      ),
    ].map(([, directive, sources]) => [directive, sources]),
  )
  const config = JSON.parse(read('src-tauri/tauri.conf.json')) as {
    app: { security: { csp: Record<string, string> } }
  }
  const { csp } = config.app.security
  expect(Object.keys(site)).toContain('script-src')
  expect({
    ...csp,
    // How the pages reach the app around them.
    'connect-src': csp['connect-src'].replace(' ipc: http://ipc.localhost', ''),
  }).toEqual({
    ...site,
    // Tauri adds a nonce of its own to this.
    'script-src': "'self'",
  })
})
