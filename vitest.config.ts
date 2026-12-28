import { defineConfig } from 'vitest/config'
import { paraglideVitePlugin } from '@inlang/paraglide-js'
import viteReact from '@vitejs/plugin-react'
import { playwright } from '@vitest/browser-playwright'

/** What depends on layout or scrolling, which jsdom doesn't do. */
const browser = ['src/**/*.browser.test.tsx']
/** Logic that never touches the page, so its tests skip jsdom. */
const logic = [
  'scripts/app/*.test.ts',
  'src/lib/!(md-center).test.ts',
  'src/lib/{convert,csv,flat,json,sql,xml}/*.test.ts',
  'src/lib/zpl/!(integration).test.ts',
]

// Kept apart from vite.config.ts: the Cloudflare and Start plugins expect a
// full app build and are not needed to unit test components and helpers.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    paraglideVitePlugin({
      project: './project.inlang',
      outdir: './src/paraglide',
      strategy: ['url', 'baseLocale'],
    }),
    viteReact(),
  ],
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'logic',
          environment: 'node',
          include: logic,
        },
      },
      {
        extends: true,
        test: {
          name: 'page',
          environment: 'jsdom',
          setupFiles: ['./src/test/setup.ts'],
          include: ['src/**/*.test.{ts,tsx}'],
          exclude: [...logic, ...browser],
        },
      },
      {
        extends: true,
        test: {
          name: 'browser',
          include: browser,
          browser: {
            enabled: true,
            // Computers and CI both have Chrome, so nothing is downloaded.
            provider: playwright({ launchOptions: { channel: 'chrome' } }),
            headless: true,
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
})
