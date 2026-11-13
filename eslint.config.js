//  @ts-check

import { tanstackConfig } from '@tanstack/eslint-config'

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
    ],
  },
]
