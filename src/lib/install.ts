import { Store } from '@tanstack/store'

// Chrome and Edge fire `beforeinstallprompt` once they would install the
// editor as an app, and hold on to their install dialog until the page asks
// for it. Other browsers, the installed app's own window and the macOS and
// Windows app never fire it, so nothing about installing shows there.

interface InstallPromptEvent extends Event {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** The browser's held install dialog, while it offers one. */
export const installStore = new Store<InstallPromptEvent | null>(null)

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    // Keeps the dialog for the editor's own button instead of a phone's
    // install banner.
    event.preventDefault()
    installStore.setState(() => event as InstallPromptEvent)
  })
  window.addEventListener('appinstalled', () => {
    installStore.setState(() => null)
  })
}

/** Opens the browser's install dialog. Each dialog can be shown only once. */
export function installApp() {
  const event = installStore.state
  installStore.setState(() => null)
  void event?.prompt()
}
