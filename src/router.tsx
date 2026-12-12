import { createRouter as createTanStackRouter } from '@tanstack/react-router'
import { createIsomorphicFn } from '@tanstack/react-start'
import { setResponseHeader } from '@tanstack/react-start/server'
import { routeTree } from './routeTree.gen'

import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query'
import { DefaultCatchBoundary } from './components/DefaultCatchBoundary'
import { NotFound } from './components/NotFound'
import { getContext } from './integrations/tanstack-query/root-provider'
import { deLocalizeUrl, localizeUrl } from './paraglide/runtime'

// After the initial assets, only label renders use the network: Labelary
// draws them and pdf.js reads the result in a worker of our own. Print
// snapshots read local blob URLs, and file search runs in an inline worker.
const pageNonce = createIsomorphicFn()
  .server(() => {
    if (import.meta.env.DEV) return undefined
    const nonce = crypto.randomUUID()
    setResponseHeader(
      'Content-Security-Policy',
      [
        "default-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
        "frame-ancestors 'none'",
        'connect-src blob: https://api.labelary.com',
        'img-src data: blob:',
        'font-src data:',
        "worker-src 'self' blob:",
        "manifest-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        `script-src 'nonce-${nonce}'`,
      ].join('; '),
    )
    // Keep the per-response nonce fresh and stop Cloudflare from adding
    // analytics or browser checks that reuse that nonce.
    setResponseHeader('Cache-Control', 'no-store, no-transform')
    setResponseHeader('Referrer-Policy', 'no-referrer')
    setResponseHeader('X-DNS-Prefetch-Control', 'off')
    return nonce
  })
  .client(() => undefined)

export function getRouter() {
  const context = getContext()

  const router = createTanStackRouter({
    routeTree,
    ssr: { nonce: pageNonce() },
    context,
    scrollRestoration: true,
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 0,
    defaultErrorComponent: DefaultCatchBoundary,
    defaultNotFoundComponent: NotFound,
    // Strip the locale prefix before matching routes, add it back to links.
    rewrite: {
      input: ({ url }) => deLocalizeUrl(url),
      output: ({ url }) => localizeUrl(url),
    },
  })

  setupRouterSsrQueryIntegration({ router, queryClient: context.queryClient })

  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
