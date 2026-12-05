// @ts-check
// Workspace conventions every puuid.com repo shares, as lint rules. This file
// is identical in each repo: edit it in repos/template, then copy it over
// (`bun scripts/check.ts` in the workspace root reports copies that drift).

const palette =
  'red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone'

/** Classes the design (vercel.com/design.md) rules out, and why. */
const forbiddenClasses = /** @type {const} */ ([
  [
    new RegExp(
      `\\b(?:bg|text|border|fill|stroke|ring|outline|decoration|divide|accent|caret|from|via|to|shadow)-(?:${palette})-\\d{2,3}\\b`,
    ),
    'use a theme token from src/styles.css (bg-muted, text-muted-foreground…), not a Tailwind palette color.',
  ],
  [
    /-\[#[0-9a-fA-F]{3,8}\]/,
    'use a theme token from src/styles.css, not a hex color.',
  ],
  [
    /\bbg-(?:gradient|linear|radial|conic)-/,
    'no decorative gradients: the design is flat and monochrome.',
  ],
  [/\banimate-(?:bounce|ping)\b/, 'no decorative motion.'],
])

/** JSX attributes people read or hear, so their text needs m.*(). */
const copyAttributes = new Set([
  'alt',
  'aria-description',
  'aria-label',
  'aria-placeholder',
  'aria-roledescription',
  'aria-valuetext',
  'label',
  'placeholder',
  'title',
])

/** Words that read the same in every locale: key names and units. */
const invariant =
  /\b(?:Esc|Enter|Tab|Shift|Ctrl|Alt|Cmd|Option|Backspace|Delete|km|cm|mm|px|ms|dpi|dpmm|kB|KB|MB|GB)\b/g

/** @param {unknown} text */
const isCopy = (text) =>
  typeof text === 'string' && /\p{L}{2,}/u.test(text.replace(invariant, ''))

const copyMessage =
  'User-facing text goes in messages/en.json and messages/fr.json, rendered with m.key().'

/** @type {import('eslint').ESLint.Plugin} */
const plugin = {
  rules: {
    'design-tokens': {
      meta: { type: 'problem', schema: [] },
      create(context) {
        /** @param {import('estree').Node} node @param {string} text */
        const check = (node, text) => {
          for (const [pattern, why] of forbiddenClasses) {
            const found = pattern.exec(text)
            if (found)
              context.report({ node, message: `\`${found[0]}\`: ${why}` })
          }
        }
        return {
          Literal: (node) => {
            if (typeof node.value === 'string') check(node, node.value)
          },
          TemplateElement: (node) => check(node, node.value.raw),
        }
      },
    },
    'no-hardcoded-copy': {
      meta: { type: 'problem', schema: [] },
      create(context) {
        return {
          /** @param {any} node */
          JSXText(node) {
            if (isCopy(node.value))
              context.report({ node, message: copyMessage })
          },
          /** @param {any} node */
          JSXAttribute(node) {
            if (!copyAttributes.has(node.name.name)) return
            const value =
              node.value?.type === 'JSXExpressionContainer'
                ? node.value.expression
                : node.value
            const text =
              value?.type === 'Literal'
                ? value.value
                : value?.type === 'TemplateLiteral' && !value.expressions.length
                  ? value.quasis[0].value.cooked
                  : null
            if (isCopy(text)) context.report({ node, message: copyMessage })
          },
        }
      },
    },
  },
}

const shadcn = 'Use shadcn/ui: bunx shadcn@latest add <component>.'
const restrictedImports = {
  paths: [
    ...['react-hook-form', 'formik'].map((name) => [
      name,
      'Use TanStack Form.',
    ]),
    ...['zustand', 'jotai', 'redux', '@reduxjs/toolkit', 'mobx'].map((name) => [
      name,
      'Use TanStack Store.',
    ]),
    ['swr', 'Use TanStack Query.'],
    ['axios', 'Use fetch inside TanStack Query.'],
    ...['react-router', 'react-router-dom'].map((name) => [
      name,
      'Use TanStack Router.',
    ]),
    ...['ag-grid-react', 'react-data-grid'].map((name) => [
      name,
      'Use TanStack Table.',
    ]),
    ...['i18next', 'react-i18next', 'react-intl'].map((name) => [
      name,
      'Use Paraglide messages: m.key().',
    ]),
    ...['styled-components', '@emotion/react', '@emotion/styled'].map(
      (name) => [name, 'Style with Tailwind classes and theme tokens.'],
    ),
    ...['framer-motion', 'motion', 'motion/react'].map((name) => [
      name,
      'No decorative motion.',
    ]),
    ...['antd', '@headlessui/react', 'react-aria-components'].map((name) => [
      name,
      shadcn,
    ]),
  ].map(([name, message]) => ({ name, message })),
  patterns: [
    { group: ['@mui/*', '@chakra-ui/*', '@mantine/*'], message: shadcn },
    // `#/` reaches everything in src; only files outside it need `../`.
    {
      regex: String.raw`^\.\./(?!.*(?:package\.json|CHANGELOG\.md(?:\?raw)?|\.css\?url)$)`,
      message: 'Import from src with the #/ alias.',
    },
  ],
}
const serverOnly = {
  name: 'cloudflare:workers',
  message: 'Server-only: use it in a *.server.ts file.',
}

/** @type {import('eslint').Linter.Config[]} */
export default [
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { puuid: plugin },
    rules: {
      'puuid/design-tokens': 'error',
      'no-restricted-imports': [
        'error',
        {
          ...restrictedImports,
          paths: [...restrictedImports.paths, serverOnly],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "MemberExpression[object.name='process'][property.name='env']",
          message: 'Read env through #/env.server.',
        },
      ],
    },
  },
  {
    files: ['src/**/*.server.ts'],
    rules: {
      'no-restricted-imports': ['error', restrictedImports],
      'no-restricted-syntax': 'off',
    },
  },
  {
    // Pictures of releases show sample content, not interface copy.
    files: ['src/**/*.tsx'],
    ignores: [
      'src/components/ui/**',
      'src/components/changelog/**',
      'src/**/*.test.tsx',
    ],
    rules: { 'puuid/no-hardcoded-copy': 'error' },
  },
]
