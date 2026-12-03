// Run by `pnpm dev` and `pnpm start` (`tsx scripts/preview/check-local.ts dev|start`): stops a
// local run that would reach production's sign-in or database (`localEnv.ts`).
import { existsSync, readFileSync } from 'node:fs'
import { localProblems } from './localEnv'

const root = new URL('../../', import.meta.url)
const read = (path: string) =>
  existsSync(new URL(path, root))
    ? readFileSync(new URL(path, root), 'utf8')
    : undefined

const command = process.argv[2] === 'start' ? 'start' : 'dev'
const built =
  command === 'start' ? read('dist/server/wrangler.json') : undefined
const problems = localProblems(command, {
  env: read('.env'),
  envPreview: read('.env.preview'),
  devVars: existsSync(new URL('.dev.vars', root)),
  builtWorker:
    built === undefined
      ? undefined
      : (JSON.parse(built) as { name?: string }).name,
})
if (problems.length > 0) {
  console.error(
    `Not starting: this local run would reach production.\n- ${problems.join('\n- ')}`,
  )
  process.exit(1)
}
