import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Kept separate from vite.config.ts so unit tests do not boot the Start/Nitro plugins.
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    // The Workers runtime is not there in Node: server code gets a stand-in for its environment.
    alias: {
      'cloudflare:workers': fileURLToPath(
        new URL('./src/server/cloudflare.stub.ts', import.meta.url),
      ),
    },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
})
