import { defineConfig } from 'vitest/config'

// Pure helpers only (timings, texts, the plan fixture, layout); scenes are checked by rendered stills.
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
