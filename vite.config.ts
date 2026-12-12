import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'
import { paraglideVitePlugin } from '@inlang/paraglide-js'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import { cloudflare } from '@cloudflare/vite-plugin'
import { redact } from '@tanstack/redact/vite'

const config = defineConfig({
  // Redact has to redirect React imports inside server dependencies too.
  ssr: { noExternal: true },
  resolve: { tsconfigPaths: true },
  // The Cloudflare plugin turns on sourcemaps for the worker build, but
  // vite:css-post reads the top-level flag and skips its map when that is
  // off (SOURCEMAP_BROKEN). Enable it here and keep the client build as it was.
  build: {
    sourcemap: true,
    assetsInlineLimit: (path) => path.endsWith('.woff2') || undefined,
  },
  environments: {
    client: {
      build: {
        sourcemap: false,
        // Editing must never fetch a chunk, worker or font based on the
        // contents of a file. Ship all tools with the initial page. Labels are
        // the exception: Labelary renders them, and pdf.js's worker loads then.
        rolldownOptions: { output: { codeSplitting: false } },
      },
    },
  },
  plugins: [
    devtools(),
    paraglideVitePlugin({
      project: './project.inlang',
      outdir: './src/paraglide',
      strategy: ['url', 'baseLocale'],
    }),
    cloudflare({ viteEnvironment: { name: 'ssr' } }),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
    babel({ presets: [reactCompilerPreset()] }),
    // Swaps react and react-dom for the TanStack Redact runtime.
    redact(),
  ],
})

export default config
