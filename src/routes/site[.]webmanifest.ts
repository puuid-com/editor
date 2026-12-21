import { createFileRoute } from '@tanstack/react-router'

import { logo } from '#/components/Logo'
import { m } from '#/paraglide/messages'
import { site } from '#/site'

// Regenerate the PNGs from favicon.svg with `bun run icons`.
import icon192 from '#public/icon-192.png?inline'
import icon512 from '#public/icon-512.png?inline'
import maskable192 from '#public/icon-maskable-192.png?inline'
import maskable512 from '#public/icon-maskable-512.png?inline'

const icon = (src: string, size: number, purpose: 'any' | 'maskable') => ({
  src,
  sizes: `${size}x${size}`,
  type: 'image/png',
  purpose,
})

export const Route = createFileRoute('/site.webmanifest')({
  server: {
    handlers: {
      GET: () =>
        Response.json(
          {
            name: site.name,
            short_name: site.name,
            description: m.site_description(),
            id: '/',
            start_url: '/',
            scope: '/',
            display: 'standalone',
            background_color: site.themeColor,
            theme_color: site.themeColor,
            // Chrome and Edge fetch these under the page's Content Security
            // Policy, which only allows data: and blob: images. An icon they
            // can't load stops them from offering to install the app.
            icons: [
              { src: logo, sizes: 'any', type: 'image/svg+xml' },
              icon(icon192, 192, 'any'),
              icon(maskable192, 192, 'maskable'),
              icon(icon512, 512, 'any'),
              icon(maskable512, 512, 'maskable'),
            ],
          },
          { headers: { 'Content-Type': 'application/manifest+json' } },
        ),
    },
  },
})
