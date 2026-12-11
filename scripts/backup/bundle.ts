// `pnpm backup:bundle`: scripts/backup/run.ts and what it imports (aws4fetch, zod) as one file for
// the backup container (workers/backup/container/run.mjs, git-ignored), built with Vite, which the
// app already uses: no other bundler is added.
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const root = fileURLToPath(new URL('../..', import.meta.url))

await build({
  configFile: false,
  root,
  logLevel: 'warn',
  publicDir: false,
  ssr: { noExternal: true, target: 'node' },
  build: {
    ssr: 'scripts/backup/run.ts',
    outDir: 'workers/backup/container',
    emptyOutDir: false,
    minify: false,
    target: 'node24',
    rollupOptions: { output: { entryFileNames: 'run.mjs', format: 'es' } },
  },
})
console.log('workers/backup/container/run.mjs written')
