// Prints a note on macOS, where WebKit can't print a frame of the page for an
// app. Its page goes to `print.rs` whole, since a view of its own can't reach
// what this one holds.
;(() => {
  const dataUrl = async (address) => {
    const response = await fetch(address)
    if (!response.ok) throw new Error(`Could not read ${address}`)
    const blob = await response.blob()
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(blob)
    })
  }

  window.editorDesktop.print = async (note, name) => {
    const page = note.documentElement.cloneNode(true)
    // What a box shows isn't in the page's text otherwise.
    for (const box of page.querySelectorAll('input'))
      box.toggleAttribute('checked', box.checked)
    await Promise.all(
      [...page.querySelectorAll('img[src^="blob:"]')].map(async (image) => {
        image.src = await dataUrl(image.src)
      }),
    )
    await window.__TAURI_INTERNALS__.invoke(
      'print_note',
      new TextEncoder().encode(page.outerHTML),
      { headers: { name: encodeURIComponent(name) } },
    )
  }
})()
