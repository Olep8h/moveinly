// What `pnpm dev` and `pnpm start` check before they run (owner, 2026-12-03: local development
// uses the Neon branch preview-d1, never production's sign-in or database). Pure: the files are
// read by `check-local.ts`.

/** The Worker's secrets a local run reads from `.env` (production's, in the owner's tree). */
export const LOCAL_SECRETS = [
  'DATABASE_URL',
  'TURNSTILE_SECRET',
  'STORAGE_ENDPOINT',
  'STORAGE_ACCESS_KEY_ID',
  'STORAGE_SECRET_ACCESS_KEY',
  'STORAGE_REGION',
] as const

/** `KEY=value` lines as wrangler reads them: comments and blank lines skipped, quotes dropped. */
export function parseEnvFile(text: string): Map<string, string> {
  const env = new Map<string, string>()
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim().replace(/^export\s+/, '')
    if (line === '' || line.startsWith('#')) continue
    const at = line.indexOf('=')
    if (at <= 0) continue
    const value = line.slice(at + 1).trim()
    env.set(line.slice(0, at).trim(), value.replace(/^(["'])(.*)\1$/, '$2'))
  }
  return env
}

const hostOf = (url: string | undefined) => {
  try {
    return url ? new URL(url).host : null
  } catch {
    return null
  }
}

/**
 * Why a local run would reach production, or [] when it would not. With `CLOUDFLARE_ENV=preview`
 * wrangler reads `.env`, then `.env.preview` over it: every production secret in `.env` must be
 * set in `.env.preview` too (empty for none), with the branch's database. `.dev.vars` would be read
 * instead of both. `start` serves a build: production's carries production's sign-in.
 */
export function localProblems(
  command: 'dev' | 'start',
  files: {
    env?: string
    envPreview?: string
    devVars?: boolean
    /** `name` in `dist/server/wrangler.json`, for `start`. */
    builtWorker?: string
  },
): string[] {
  const problems: string[] = []
  if (files.devVars)
    problems.push(
      '.dev.vars is read instead of .env and .env.preview: move its values into .env.preview (docs/preview.md).',
    )
  const env = parseEnvFile(files.env ?? '')
  const secrets = LOCAL_SECRETS.filter((key) => (env.get(key) ?? '') !== '')
  if (secrets.length === 0) return problems
  if (command === 'start' && files.builtWorker !== 'moveinly-preview')
    problems.push(
      "This build is production's (its sign-in is production's): build with `CLOUDFLARE_ENV=preview pnpm build` before `pnpm start`.",
    )
  if (files.envPreview === undefined) {
    problems.push(
      '.env holds production secrets and there is no .env.preview: create it for the Neon branch preview-d1 (docs/preview.md).',
    )
    return problems
  }
  const preview = parseEnvFile(files.envPreview)
  const missing = secrets.filter((key) => !preview.has(key))
  if (missing.length > 0)
    problems.push(
      `.env.preview does not set ${missing.join(', ')}: production's values from .env would be used. Set them (empty for none).`,
    )
  const productionDb = hostOf(env.get('DATABASE_URL'))
  if (
    productionDb !== null &&
    hostOf(preview.get('DATABASE_URL')) === productionDb
  )
    problems.push(
      `.env.preview's DATABASE_URL is production's database (${productionDb}): use the branch preview-d1.`,
    )
  return problems
}
