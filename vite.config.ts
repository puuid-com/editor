import { defineConfig } from 'vite'
import type { Plugin, Rolldown } from 'vite'
import { devtools } from '@tanstack/devtools-vite'
import { paraglideVitePlugin } from '@inlang/paraglide-js'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import { cloudflare } from '@cloudflare/vite-plugin'
import { redact } from '@tanstack/redact/vite'

/** What the editor and the other pages start with, besides their imports. */
const STARTUP = {
  app: [
    'node_modules/@tanstack/react-start/dist/plugin/default-entry/client.tsx',
    'src/routes/index.tsx?tsr-split=component---loader',
  ],
  site: [
    'src/routes/_site.tsx?tsr-split=component',
    'src/routes/_site/about.tsx?tsr-split=component',
    'src/routes/_site/changelog.tsx?tsr-split=component',
    'src/routes/_site/privacy.tsx?tsr-split=component',
  ],
}

/**
 * Names the file a module goes in. A page shows up once its startup files are
 * in, without waiting for the tools behind dynamic imports, and browsers keep
 * the library files across releases. Start's own client code imports the
 * routes, so it doesn't count as a library.
 */
function fileName(): Rolldown.CodeSplittingNameFunction {
  const startup = new Map<string, string>()
  return (id, ctx) => {
    if (!startup.size)
      for (const [name, paths] of Object.entries(STARTUP)) {
        const modules = new Set<string>()
        for (const path of paths) {
          const root = `${import.meta.dirname}/${path}`
          if (!ctx.getModuleInfo(root)) throw new Error(`${path} isn't built.`)
          modules.add(root)
        }
        for (const module of modules) {
          if (startup.has(module)) continue
          startup.set(module, name)
          const info = ctx.getModuleInfo(module)
          for (const imported of info?.importedIds ?? []) modules.add(imported)
        }
      }
    const name = startup.get(id)
    const library =
      /node_modules\/(?!@tanstack\/(?:react-)?start)|vite\/preload-helper/
    if (library.test(id)) return name ? 'libraries' : 'on-demand-libraries'
    return name ?? 'on-demand-app'
  }
}

/**
 * Fetches every chunk the entry doesn't import with the page, and the styles
 * they need. Waiting for the first use would tell the network which kind of
 * file is open.
 */
function preloadChunks(): Plugin {
  return {
    name: 'preload-chunks',
    enforce: 'post',
    applyToEnvironment: (environment) => environment.name === 'client',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const chunks = Object.values(bundle).filter((c) => c.type === 'chunk')
        const entry = chunks.find((chunk) => chunk.isEntry)
        if (!entry) return this.error('No entry to preload the chunks from.')
        const files = new Set<string>()
        for (const chunk of chunks) {
          if (chunk !== entry && !entry.imports.includes(chunk.fileName))
            files.add(`/${chunk.fileName}`)
          for (const css of chunk.viteMetadata?.importedCss ?? [])
            files.add(`/${css}`)
        }
        // The page's Content Security Policy only lets its own nonce through.
        entry.code += `
const { nonce } = document.querySelector('script[nonce]') ?? {}
for (const href of ${JSON.stringify([...files])}) {
  if (document.querySelector('link[href="' + href + '"]')) continue
  const link = document.createElement('link')
  const rel = href.endsWith('.css') ? 'stylesheet' : 'modulepreload'
  document.head.append(Object.assign(link, { rel, fetchPriority: 'low', nonce, href }))
}
`
      },
    },
  }
}

const config = defineConfig(({ command }) => ({
  // Redact has to redirect React imports inside server dependencies too.
  ssr: { noExternal: true },
  resolve: { tsconfigPaths: true },
  // Rust builds of the macOS and Windows app write thousands of files.
  server: { watch: { ignored: ['**/src-tauri/**'] } },
  // The Cloudflare plugin turns on sourcemaps for the worker build, but
  // vite:css-post reads the top-level flag and skips its map when that is
  // off (SOURCEMAP_BROKEN). Enable it here and keep the client build as it was.
  build: {
    // Skips the re-exports nobody imports, such as thousands of icons.
    rolldownOptions: { experimental: { lazyBarrel: true } },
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
        // `fileName` keeps what a page starts with apart, and `preloadChunks`
        // fetches the rest right behind it.
        rolldownOptions: {
          output: {
            // Dynamic imports still defer running what they name.
            strictExecutionOrder: true,
            codeSplitting: {
              includeDependenciesRecursively: false,
              groups: [{ name: fileName() }],
            },
          },
        },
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
    // Oxc runs the React Compiler for builds in a fraction of Babel's time. In
    // development it doesn't reset what a component cached before a hot update,
    // which breaks the page under Redact, so Babel stays there.
    viteReact({ compiler: command === 'build' }),
    command === 'serve' && babel({ presets: [reactCompilerPreset()] }),
    // Swaps react and react-dom for the TanStack Redact runtime.
    redact(),
    preloadChunks(),
  ],
}))

export default config
