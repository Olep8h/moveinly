// Scores the catalogue's pictures by style, a portion per run (GitHub Actions,
// .github/workflows/catalogue-style-scores.yml): pairs not scored yet by the current model, in
// random order, for at most 90 minutes (`STYLE_BUDGET_MS`); then the statistics.
// `CATALOGUE_STYLE_SCORES=off` stops it at once. See docs/superpowers/specs/2026-11-29-style-scores-design.md.
import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import { STYLE_MODEL } from '#/server/catalogue/styleModel'
import { STYLE_BUDGET_MS, runStyleScores } from '#/server/catalogue/styleScores'
import { realScoring } from './style/scoring'

const DAY = 24 * 60 * 60 * 1000

async function main() {
  if (process.env.CATALOGUE_STYLE_SCORES === 'off') {
    console.log('style scores: off')
    return
  }
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set')
  const db = drizzle(neon(url))
  const log = (line: string) => {
    console.log(`${new Date().toISOString().slice(11, 19)} ${line}`)
  }
  const real = await realScoring()
  try {
    const result = await runStyleScores(db, {
      ...real,
      model: STYLE_MODEL,
      now: () => new Date(),
      budgetMs: STYLE_BUDGET_MS,
      // A new order each night; the same within a run.
      seed: Math.floor(Date.now() / DAY),
      log,
    })
    log(`style scores: ${JSON.stringify(result)}`)
  } finally {
    await real.close()
  }
}

await main()
