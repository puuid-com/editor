// The editor also runs as a macOS and Windows app (src-tauri/), which loads
// these pages with a bridge to its native side, made in src-tauri/src/disk.js.
// There, files live in folders on disk rather than in the browser: a workspace
// folder is always open, and saving goes to a file in it.

/** What the app adds to the page before the editor loads. */
export interface Desktop {
  /** The path suggested for the first workspace folder. */
  defaultWorkspace: () => Promise<string>
  /** Creates that folder if it's missing. */
  createDefaultWorkspace: () => Promise<FileSystemDirectoryHandle>
  /**
   * Makes a handle read from IndexedDB work again. The app's handles are its
   * own objects, and storing one keeps only its data.
   */
  reviveHandle: <T extends FileSystemHandle>(stored: T) => T
  /** Awaited before the app closes. */
  beforeQuit: (() => Promise<void>) | null
  /**
   * Opens the print dialog for the page of a frame, on macOS. WebKit has no
   * other way to print one there. Windows prints like a browser.
   */
  print?: (note: Document, name: string) => Promise<void>
}

declare global {
  interface Window {
    editorDesktop?: Desktop
  }
}

/** The bridge to the app around the page, or undefined on the website. */
export const desktop = () =>
  typeof window === 'undefined' ? undefined : window.editorDesktop

export const reviveHandle = <T extends FileSystemHandle>(stored: T): T =>
  desktop()?.reviveHandle(stored) ?? stored
