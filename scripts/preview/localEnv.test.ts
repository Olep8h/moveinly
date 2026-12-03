import { describe, expect, it } from 'vitest'
import { localProblems, parseEnvFile } from './localEnv'

const PROD = [
  'DATABASE_URL=postgresql://u:p@ep-prod-pooler.neon.tech/db',
  'TURNSTILE_SECRET=t',
  'STORAGE_ENDPOINT=https://prod.storage',
  'STORAGE_ACCESS_KEY_ID=a',
  'STORAGE_SECRET_ACCESS_KEY=s',
  'STORAGE_REGION=r',
].join('\n')
const PREVIEW = [
  '# the branch',
  'DATABASE_URL="postgresql://u:p@ep-branch-pooler.neon.tech/db"',
  'TURNSTILE_SECRET=t',
  'STORAGE_ENDPOINT=',
  'STORAGE_ACCESS_KEY_ID=',
  'STORAGE_SECRET_ACCESS_KEY=',
  'STORAGE_REGION=',
].join('\n')

describe('parseEnvFile', () => {
  it('reads keys and values, skips comments, drops quotes and export', () => {
    const env = parseEnvFile('# c\n\nexport A="1"\nB=\nC = x=y \n')
    expect([...env]).toEqual([
      ['A', '1'],
      ['B', ''],
      ['C', 'x=y'],
    ])
  })
})

describe('localProblems for pnpm dev', () => {
  it('is fine with no .env at all (no database, no secrets)', () => {
    expect(localProblems('dev', {})).toEqual([])
  })

  it('is fine when .env.preview covers every production secret with the branch', () => {
    expect(localProblems('dev', { env: PROD, envPreview: PREVIEW })).toEqual([])
  })

  it('refuses production secrets without .env.preview', () => {
    expect(localProblems('dev', { env: PROD }).join(' ')).toMatch(
      /\.env\.preview/,
    )
  })

  it('names every production secret .env.preview leaves to fall through', () => {
    const problems = localProblems('dev', {
      env: PROD,
      envPreview: 'DATABASE_URL=postgresql://u:p@ep-branch-pooler.neon.tech/db',
    })
    expect(problems.join(' ')).toMatch(/STORAGE_ENDPOINT/)
    expect(problems.join(' ')).toMatch(/TURNSTILE_SECRET/)
    expect(problems.join(' ')).not.toMatch(/DATABASE_URL/)
  })

  it("refuses a .env.preview that points at production's database host", () => {
    expect(
      localProblems('dev', {
        env: PROD,
        envPreview: PREVIEW.replace('ep-branch', 'ep-prod'),
      }).join(' '),
    ).toMatch(/DATABASE_URL/)
  })

  it('refuses .dev.vars, which wrangler would read instead of the .env files', () => {
    expect(localProblems('dev', { devVars: true }).join(' ')).toMatch(
      /\.dev\.vars/,
    )
  })
})

describe('localProblems for pnpm start', () => {
  it("refuses production's build beside production secrets", () => {
    expect(
      localProblems('start', {
        env: PROD,
        envPreview: PREVIEW,
        builtWorker: 'moveinly',
      }).join(' '),
    ).toMatch(/CLOUDFLARE_ENV=preview pnpm build/)
  })

  it("starts the preview's build", () => {
    expect(
      localProblems('start', {
        env: PROD,
        envPreview: PREVIEW,
        builtWorker: 'moveinly-preview',
      }),
    ).toEqual([])
  })

  it('starts any build where there are no secrets (CI)', () => {
    expect(localProblems('start', { builtWorker: 'moveinly' })).toEqual([])
  })
})
