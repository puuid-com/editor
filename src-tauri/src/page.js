// Runs before the editor's own code. The pages load from tauri://localhost on
// macOS and http://tauri.localhost on Windows, and the editor expects to be at
// its web address, in a Chromium browser.
;(() => {
  const site = 'https://editor.puuid.com'

  // The router only takes http(s) pages for its own, and leaves the first one
  // unloaded otherwise. This is where it reads the address from.
  Object.defineProperty(window, 'origin', { value: site, configurable: true })

  // A share link has to open on the website, for someone without the app.
  const { clipboard } = navigator
  const writeText = clipboard.writeText.bind(clipboard)
  clipboard.writeText = (text) =>
    writeText(
      text.startsWith(`${location.origin}/`)
        ? site + text.slice(location.origin.length)
        : text,
    )
})()
