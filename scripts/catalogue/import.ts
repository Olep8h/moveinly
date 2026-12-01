// The nightly import of the catalogue (GitHub Actions, .github/workflows/catalogue-import.yml):
// every shop whose feed address is set is read as it arrives and written to the database.
// Run locally only against a development branch of the database: `pnpm catalogue:import`.
import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import { decodeFeed, withIdleTimeout } from '#/server/catalogue/feedStream'
import {
  acceptedShrinks,
  healthSummary,
  importAlerts,
} from '#/server/catalogue/importHealth'
import type { Alert } from '#/server/catalogue/importHealth'
import { importShop } from '#/server/catalogue/importShop'
import { lastRuns } from '#/server/catalogue/importRuns'
import { SHOPS } from '#/server/catalogue/shops'
import { databaseSizeMb } from '#/server/catalogue/store'

/** A feed that sends nothing for this long is given up for tonight. */
const FEED_IDLE_MS = 120_000

export const FEED_AGENT =
  'moveinly-catalogue/1.0 (+https://moveinly.moveinly.workers.dev)'

async function main() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set')
  const db = drizzle(neon(url))
  // The owner's one-off "this shop really shrank" (workflow_dispatch input accept_shrink).
  const acceptShrink = acceptedShrinks(
    process.env.CATALOGUE_ACCEPT_SHRINK,
    SHOPS.map((shop) => shop.id),
  )
  if (acceptShrink.size > 0)
    console.log(`shrink accepted for: ${[...acceptShrink].join(', ')}`)
  /** Shops whose run raised an alert (importHealth.ts): the job fails at the end. */
  const alerted: string[] = []
  const summaries: string[] = []
  for (const shop of SHOPS) {
    const feed = process.env[shop.feedEnv]
    if (!feed) {
      console.log(`${shop.id}: skipped, ${shop.feedEnv} is not set`)
      continue
    }
    const since = new Date()
    let threw: string | undefined
    try {
      const response = await fetch(feed, {
        headers: { 'user-agent': FEED_AGENT },
      })
      if (!response.ok || !response.body)
        throw new Error(`the feed answered ${response.status}`)
      const result = await importShop(
        db,
        shop,
        withIdleTimeout(decodeFeed(response.body), FEED_IDLE_MS),
        () => new Date(),
        { acceptShrink: acceptShrink.has(shop.id) },
      )
      console.log(`${shop.id}: ${JSON.stringify(result)}`)
    } catch (error) {
      threw = error instanceof Error ? error.message : String(error)
      console.error(`${shop.id}: failed:`, error)
    }
    let alerts: Alert[]
    try {
      alerts = importAlerts({
        threw,
        ...(await lastRuns(db, shop.id, since)),
        acceptedShrink: acceptShrink.has(shop.id),
      })
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      alerts = [
        ...(threw === undefined
          ? []
          : importAlerts({ threw, run: null, previous: null })),
        { rule: 'log-unread', message: `the run log was not read: ${reason}` },
      ]
    }
    summaries.push(healthSummary(shop.id, alerts))
    if (alerts.length > 0) alerted.push(shop.id)
  }
  // Every shop is imported; the summary comes at the end, where the log is read first.
  console.log(`\nhealth:\n${summaries.join('\n')}`)
  // The free plan holds 512 MB: the report says how much of it the database uses.
  try {
    console.log(`database: ${await databaseSizeMb(db)} MB`)
  } catch (error) {
    console.error('database size: not read:', error)
  }
  // A failed job is what makes GitHub e-mail the owner.
  if (alerted.length > 0) {
    console.error(`alerts in: ${alerted.join(', ')}`)
    process.exitCode = 1
  }
}

await main()
