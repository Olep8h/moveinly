// Run by `pnpm run deploy:preview` before the build: the preview must have its own auth service,
// never the production one (its accounts, sessions and projects would then be production's).
import { readFileSync } from 'node:fs'

const config = readFileSync(
  new URL('../../wrangler.jsonc', import.meta.url),
  'utf8',
)
const urls = [...config.matchAll(/"NEON_AUTH_URL":\s*"([^"]*)"/g)].map(
  (m) => m[1],
)
if (urls.length !== 2) {
  console.error(
    'wrangler.jsonc: expected NEON_AUTH_URL for production and for env.preview.',
  )
  process.exit(1)
}
const [production, preview] = urls
if (!preview.startsWith('https://') || preview === production) {
  console.error(
    'env.preview.vars.NEON_AUTH_URL must be the auth URL of the Neon branch preview-d1 ' +
      '(Neon console: the branch, Auth), not a placeholder and not the production one.',
  )
  process.exit(1)
}
console.log('Preview auth service:', new URL(preview).host)
