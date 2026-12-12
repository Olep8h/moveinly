//  @ts-check

import { tanstackConfig } from '@tanstack/eslint-config'
import remotion from '@remotion/eslint-plugin'
import reactHooks from 'eslint-plugin-react-hooks'

// The app's rules (`../eslint.config.js`) plus Remotion's own, which catch what would not render
// the same twice (random numbers, timers, plain <img>).
export default [
  ...tanstackConfig,
  {
    rules: {
      'import/no-cycle': 'off',
      'import/order': 'off',
      'sort-imports': 'off',
      '@typescript-eslint/array-type': 'off',
      '@typescript-eslint/require-await': 'off',
      'pnpm/json-enforce-catalog': 'off',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks, '@remotion': remotion },
    rules: {
      ...remotion.configs.recommended.rules,
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
  {
    ignores: ['eslint.config.js', 'prettier.config.js', 'out/**'],
  },
]
