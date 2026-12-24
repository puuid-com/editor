import assert from 'node:assert/strict'
import { chromium } from 'playwright'

// Run against a production preview. A fresh browser context for each paste
// prevents an earlier test's cache or saved drafts from hiding a request.
const url = new URL(process.argv[2] ?? 'http://localhost:4173')
const browser = await chromium.launch({ channel: 'chrome' })
const samples = [
  ['JSON', '{"token":"dummy-secret"}'],
  [
    'Markdown',
    '# Demo\n\n![Remote](https://example.invalid/dummy-secret)\n\n![Relative](/dummy-secret)\n\n```mermaid\ngraph LR\nA-->B\n```',
  ],
  ['ZPL', '^XA^FO50,50^A0N,42,24^FDdummy-secret^FS^XZ'],
] as const

try {
  for (const [type, text] of samples) {
    const page = await browser.newPage()
    const context = page.context()
    const requests: string[] = []
    let labelRequests = 0
    let editing = false
    context.on('request', (request) => {
      const target = new URL(request.url())
      if (['data:', 'blob:'].includes(target.protocol)) return
      // Labels are the exception: Labelary renders them, and the worker that
      // reads its PDF loads with the first one.
      if (type === 'ZPL' && editing) {
        if (target.origin === 'https://api.labelary.com') {
          labelRequests++
          return
        }
        if (
          target.origin === url.origin &&
          /^\/assets\/pdf\.worker[^/]*$/.test(target.pathname)
        )
          return
      }
      if (
        editing ||
        target.origin !== url.origin ||
        target.pathname.startsWith('/cdn-cgi/') ||
        request.method() !== 'GET'
      )
        requests.push(request.url())
    })
    page.on('websocket', (socket) => requests.push(socket.url()))
    const response = await page.goto(url.href)
    const headers = response?.headers()
    assert.match(headers?.['cache-control'] ?? '', /no-transform/)
    const policy = headers?.['content-security-policy'] ?? ''
    assert.match(policy, /connect-src blob: https:\/\/api\.labelary\.com;/)
    assert.match(policy, /img-src data: blob:;/)
    const editor = page.locator('.cm-content').first()
    await editor.waitFor()
    editing = true
    await page.getByRole('button', { name: 'Type of the new file' }).click()
    await page.getByRole('menuitemcheckbox', { name: type }).click()
    await editor.focus()
    await editor.evaluate((element, content) => {
      const clipboardData = new DataTransfer()
      clipboardData.setData('text/plain', content)
      element.dispatchEvent(
        new ClipboardEvent('paste', {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      )
    }, text)
    await page
      .locator('.cm-content')
      .getByText('dummy-secret', { exact: false })
      .first()
      .waitFor()
    if (type === 'Markdown')
      await page.locator('[data-mermaid] svg').first().waitFor()
    if (type === 'ZPL') {
      await page.locator('canvas').first().waitFor()
      await page.getByRole('button', { name: 'What to do with' }).click()
      await page.getByRole('button', { name: 'Download PDF' }).click()
      await page.getByRole('dialog').getByRole('textbox').waitFor()
      const download = page.waitForEvent('download')
      await page.keyboard.press('Enter')
      assert.equal(await (await download).failure(), null)
    }
    // Include debounced previews and idle work in the observation window.
    await page.waitForTimeout(1500)
    assert.deepEqual(requests, [], type)
    if (type === 'ZPL')
      assert.ok(labelRequests > 0, 'Labelary rendered the label')
    await page.close()
    console.log(`${type} passed`)
  }
} finally {
  await browser.close()
}
