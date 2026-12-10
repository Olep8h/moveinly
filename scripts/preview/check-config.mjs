// Run by `pnpm run deploy:preview`. Before the build (`config`): `env.preview` has its own auth
// service. After it (`build`): what is about to be published is the preview Worker with that
// service, never production's (its accounts, sessions and projects would then be production's).
import { readFileSync } from 'node:fs'

const read = (path) =>
  readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
const fail = (message) => {
  console.error(message)
  process.exit(1)
}

const source = read('wrangler.jsonc')
const envAt = source.indexOf('"env"')
const urlsIn = (text) =>
  [...text.matchAll(/"NEON_AUTH_URL":\s*"([^"]*)"/g)].map((m) => m[1])
const [production] = urlsIn(envAt === -1 ? source : source.slice(0, envAt))
const [preview] = envAt === -1 ? [] : urlsIn(source.slice(envAt))
if (!production)
  fail('wrangler.jsonc: no production NEON_AUTH_URL before "env".')
if (!preview || !preview.startsWith('https://') || preview === production)
  fail(
    'env.preview.vars.NEON_AUTH_URL must be the auth URL of the Neon branch preview-d1 ' +
      '(Neon console: the branch, Auth), not a placeholder and not the production one.',
  )

if (process.argv[2] === 'build') {
  const built = JSON.parse(read('dist/server/wrangler.json'))
  if (built.name !== 'moveinly-preview')
    fail(
      `The build is for "${built.name}", not moveinly-preview: not publishing.`,
    )
  if (built.vars?.NEON_AUTH_URL !== preview)
    fail('The build does not carry the preview auth URL: not publishing.')
  // Production's domains (moveinly.app) must never point at the preview Worker.
  if ((built.routes ?? []).length > 0 || built.route)
    fail(
      'The preview build carries routes (production domains?): not publishing.',
    )
  if (!String(built.vars?.APP_ORIGIN ?? '').endsWith('.workers.dev'))
    fail(
      'The preview build does not carry the preview APP_ORIGIN: not publishing.',
    )
}
console.log('Preview auth service:', new URL(preview).host)
