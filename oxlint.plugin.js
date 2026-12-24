// The workspace's own rules (eslint.conventions.js) for Oxlint, plus the ESLint
// rules they and TanStack's config use that Oxlint can't run natively: it has no
// no-restricted-syntax, and its no-restricted-imports has no look-ahead.
import { builtinRules } from 'eslint/use-at-your-own-risk'

import conventions from './eslint.conventions.js'

export default {
  meta: { name: 'puuid' },
  rules: {
    ...conventions[0].plugins?.puuid.rules,
    'no-restricted-imports': builtinRules.get('no-restricted-imports'),
    'no-restricted-syntax': builtinRules.get('no-restricted-syntax'),
    'type-parameter-names': builtinRules.get('no-restricted-syntax'),
  },
}
