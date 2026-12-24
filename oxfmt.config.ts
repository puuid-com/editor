import { defineConfig } from 'oxfmt'

export default defineConfig({
  semi: false,
  singleQuote: true,
  trailingComma: 'all',
  printWidth: 80,
  sortPackageJson: false,
  ignorePatterns: [
    'package-lock.json',
    'pnpm-lock.yaml',
    'yarn.lock',
    // Inlang regenerates everything in its project folder except settings.json
    'project.inlang/*',
    '!project.inlang/settings.json',
    'src/routeTree.gen.ts',
    // Formatted in repos/template, which it has to match byte for byte
    'src/lib/conventions.test.ts',
    // The stageshow kit, vendored into the app
    'src/components/showcase/kit/',
  ],
})
