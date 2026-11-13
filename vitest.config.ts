import { defineConfig } from 'vitest/config'

// Kept separate from vite.config.ts so unit tests do not boot the Start/Nitro plugins.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
})
