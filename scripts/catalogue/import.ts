// The nightly import of the catalogue (GitHub Actions, .github/workflows/catalogue-import.yml):
// every shop whose feed address is set is read as it arrives and written to the database.
// Run locally only against a development branch of the database: `pnpm catalogue:import`.
import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import { decodeFeed, withIdleTimeout } from '#/server/catalogue/feedStream'
import {
  acceptedShrinks,
  databaseSizeUnreadWarning,
  databaseSizeWarning,
  importAlerts,
  importJobHealth,
  overdueAlerts,
  warningAnnotation,
} from '#/server/catalogue/importHealth'
import type {
  Alert,
  ShopOutcome,
  Warning,
} from '#/server/catalogue/importHealth'
import { importShop } from '#/server/catalogue/importShop'
import { lastRuns } from '#/server/catalogue/importRuns'
import { SHOPS } from '#/server/catalogue/shops'
import { databaseSizeMb } from '#/server/catalogue/store'
import { PRODUCTION_ORIGIN } from '#/lib/site'

/** A feed that sends nothing for this long is given up for tonight. */
const FEED_IDLE_MS = 120_000

export const FEED_AGENT = `moveinly-catalogue/1.0 (+${PRODUCTION_ORIGIN})`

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
  /** What became of each shop (importHealth.ts): the job fails at the end on an alert. */
  const outcomes: ShopOutcome[] = []
  for (const shop of SHOPS) {
    const feed = process.env[shop.feedEnv]
    if (!feed) {
      console.log(`${shop.id}: skipped, ${shop.feedEnv} is not set`)
      outcomes.push({ shop: shop.id, skipped: shop.feedEnv })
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
      const history = await lastRuns(db, shop.id, since)
      alerts = [
        ...importAlerts({
          threw,
          run: history.run,
          previous: history.previous,
          acceptedShrink: acceptShrink.has(shop.id),
        }),
        ...overdueAlerts({
          now: new Date(),
          lastCompleteAt: history.lastCompleteAt,
          firstRunAt: history.firstRunAt,
        }),
      ]
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      alerts = [
        ...(threw === undefined
          ? []
          : importAlerts({ threw, run: null, previous: null })),
        { rule: 'log-unread', message: `the run log was not read: ${reason}` },
      ]
    }
    outcomes.push({ shop: shop.id, alerts })
  }
  // The free plan holds 512 MB: the report says how much of it the database uses, and warns
  // (without failing the job) over DATABASE_WARN_AT_MB.
  const warnings: Warning[] = []
  try {
    const mb = await databaseSizeMb(db)
    console.log(`database: ${mb} MB`)
    const warning = databaseSizeWarning(mb)
    if (warning) warnings.push(warning)
  } catch (error) {
    console.error('database size: not read:', error)
    // An unchecked size is shown too, still without failing the job.
    warnings.push(
      databaseSizeUnreadWarning(
        error instanceof Error ? error.message : String(error),
      ),
    )
  }
  // Every shop is imported; the summary comes at the end, where the log is read first.
  const health = importJobHealth(outcomes, warnings)
  console.log(`\nhealth:\n${health.summary}`)
  for (const warning of warnings) console.log(warningAnnotation(warning))
  // A failed job is what makes GitHub e-mail the owner.
  if (health.failed) {
    if (health.alerted.length > 0)
      console.error(`alerts in: ${health.alerted.join(', ')}`)
    process.exitCode = 1
  }
}

await main()
