import { useSyncExternalStore } from 'react'

import { desktop } from '#/lib/desktop'

const never = () => () => {}

/** The bridge to the macOS or Windows app, undefined on the website and the server. */
export function useDesktop() {
  return useSyncExternalStore(never, desktop, () => undefined)
}
