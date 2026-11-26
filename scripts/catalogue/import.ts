// The nightly import of the catalogue (GitHub Actions, .github/workflows/catalogue-import.yml):
// every shop whose feed address is set is read as it arrives and written to the database.
// Run locally only against a development branch of the database: `pnpm catalogue:import`.
import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import { importShop } from '#/server/catalogue/importShop'
import { SHOPS } from '#/server/catalogue/shops'

export const FEED_AGENT =
  'moveinly-catalogue/1.0 (+https://moveinly.moveinly.workers.dev)'

async function* text(body: ReadableStream<Uint8Array>): AsyncIterable<string> {
  const decoder = new TextDecoder()
  for await (const bytes of body) yield decoder.decode(bytes, { stream: true })
  const rest = decoder.decode()
  if (rest) yield rest
}

async function main() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set')
  const db = drizzle(neon(url))
  let failed = 0
  for (const shop of SHOPS) {
    const feed = process.env[shop.feedEnv]
    if (!feed) {
      console.log(`${shop.id}: skipped, ${shop.feedEnv} is not set`)
      continue
    }
    try {
      const response = await fetch(feed, {
        headers: { 'user-agent': FEED_AGENT },
      })
      if (!response.ok || !response.body)
        throw new Error(`the feed answered ${response.status}`)
      const result = await importShop(
        db,
        shop,
        text(response.body),
        () => new Date(),
      )
      console.log(`${shop.id}: ${JSON.stringify(result)}`)
    } catch (error) {
      failed++
      console.error(`${shop.id}: failed:`, error)
    }
  }
  if (failed > 0) process.exitCode = 1
}

await main()
