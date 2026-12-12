//  @ts-check

import { tanstackConfig } from '@tanstack/eslint-config'
import reactHooks from 'eslint-plugin-react-hooks'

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
    // Hooks called conditionally or out of order break at run time, not at build time.
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
  {
    // The domain layer is pure TypeScript: no UI, state or storage libraries, no app code.
    files: ['src/domain/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            'react',
            'react-dom',
            'konva',
            'react-konva',
            'zustand',
            'dexie',
          ],
          patterns: [
            '#/features/*',
            '#/routes/*',
            '#/components/*',
            'react/*',
            'react-dom/*',
            'zustand/*',
          ],
        },
      ],
    },
  },
  {
    ignores: [
      'eslint.config.js',
      'prettier.config.js',
      'src/paraglide/**',
      'src/routeTree.gen.ts',
      '.output/**',
      '.nitro/**',
      '.tanstack/**',
      // Throwaway mockups for the owner: plain browser scripts, not part of the app.
      'docs/mockups/**',
      // Left behind by a Playwright run.
      'playwright-report/**',
      'test-results/**',
      // The video is its own package with its own lint (`video/eslint.config.js`).
      'video/**',
    ],
  },
]
