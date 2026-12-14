// The job and what it imports (aws4fetch, zod) as one file, built with Vite, which the app already
// uses: no other bundler is added.
//   tsx scripts/backup/bundle.ts mac <folder>   job.mjs for the Mac (mac/install.sh)
//   tsx scripts/backup/bundle.ts container      workers/backup/container/run.mjs (git-ignored)
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const root = fileURLToPath(new URL('../..', import.meta.url))
const [kind, folder] = process.argv.slice(2)
if (kind !== 'container' && !(kind === 'mac' && folder))
  throw new Error('bundle.ts mac <folder>, or bundle.ts container')
const target =
  kind === 'mac'
    ? { entry: 'scripts/backup/mac/main.ts', outDir: folder, file: 'job.mjs' }
    : {
        entry: 'scripts/backup/run.ts',
        outDir: 'workers/backup/container',
        file: 'run.mjs',
      }

await build({
  configFile: false,
  root,
  logLevel: 'warn',
  publicDir: false,
  ssr: { noExternal: true, target: 'node' },
  build: {
    ssr: target.entry,
    outDir: target.outDir,
    emptyOutDir: false,
    minify: false,
    target: 'node22',
    rollupOptions: { output: { entryFileNames: target.file, format: 'es' } },
  },
})
console.log(`${join(target.outDir, target.file)} written`)
