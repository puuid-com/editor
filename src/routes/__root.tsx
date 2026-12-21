import {
  HeadContent,
  Outlet,
  ScriptOnce,
  Scripts,
  createRootRouteWithContext,
} from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import TanStackQueryDevtools from '#/integrations/tanstack-query/devtools'

import { logo } from '#/components/Logo'
import { TooltipProvider } from '#/components/ui/tooltip'
import { codeFontScript } from '#/lib/code-font'
// Listens from startup: Chrome and Edge offer installing only once per load,
// often before the editor's sidebar has loaded.
import '#/lib/install'
import { centerScript } from '#/lib/md-center'
import { rescueScript } from '#/lib/rescue/script'
import { seo } from '#/lib/seo'
import { themeScript } from '#/lib/theme'
import { m } from '#/paraglide/messages'
import { getLocale, getTextDirection } from '#/paraglide/runtime'
import { site } from '#/site'

import appleIcon from '#public/apple-touch-icon.png?inline'
import appCss from '../styles.css?url'

import type { AnyRouteMatch } from '@tanstack/react-router'
import type { QueryClient } from '@tanstack/react-query'

interface MyRouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  beforeLoad: async () => {
    // Other redirect strategies are possible; see
    // https://github.com/TanStack/router/tree/main/examples/react/i18n-paraglide#offline-redirect
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('lang', getLocale())
    }
  },

  head: ({ matches }) => {
    // Site-wide defaults; routes override them with their own seo() call.
    const defaults = seo({
      title: m.seo_title(),
      // The client-only editor needs server defaults; other routes own their links.
      path: matches.some((match: AnyRouteMatch) => match.routeId === '/')
        ? '/'
        : undefined,
    })
    return {
      meta: [
        { charSet: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: site.themeColor },
        ...defaults.meta,
      ],
      links: [
        ...defaults.links,
        { rel: 'stylesheet', href: appCss },
        { rel: 'icon', href: logo, type: 'image/svg+xml' },
        { rel: 'apple-touch-icon', href: appleIcon },
        { rel: 'manifest', href: '/site.webmanifest' },
      ],
    }
  },
  shellComponent: RootDocument,
  component: RootLayout,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    // The theme, font and centering scripts change <html> before hydration.
    <html lang={getLocale()} dir={getTextDirection()} suppressHydrationWarning>
      <head>
        {/* First, so it hears of everything that goes wrong after it. */}
        <ScriptOnce>{rescueScript()}</ScriptOnce>
        <ScriptOnce>{themeScript}</ScriptOnce>
        <ScriptOnce>{codeFontScript}</ScriptOnce>
        <ScriptOnce>{centerScript}</ScriptOnce>
        <HeadContent />
      </head>
      <body spellCheck={false}>
        {children}
        <TanStackDevtools
          config={{
            // Clear of the status bar's and sidebar's corner controls.
            position: 'middle-right',
          }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
            TanStackQueryDevtools,
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}

function RootLayout() {
  return (
    <TooltipProvider
      delayDuration={1000}
      skipDelayDuration={0}
      disableHoverableContent
    >
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:ring-1 focus:ring-ring"
      >
        {m.skip_to_content()}
      </a>
      <Outlet />
    </TooltipProvider>
  )
}
