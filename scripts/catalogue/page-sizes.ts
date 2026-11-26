// Reads missing sizes from product pages, a portion per run (GitHub Actions,
// .github/workflows/catalogue-page-sizes.yml). `CATALOGUE_PAGE_SIZES=off` stops it at once.
import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import { PAGE_AGENT, readPageSizes } from '#/server/catalogue/pageSizes'

/** Pages per run: at one every three seconds, about 75 minutes. */
const PORTION = 1500
/** A page larger than this is not a product page we can read. */
const MAX_PAGE_BYTES = 5_000_000

async function main() {
  if (process.env.CATALOGUE_PAGE_SIZES === 'off') {
    console.log('page sizes: off')
    return
  }
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set')
  const db = drizzle(neon(url))
  const headers = { 'user-agent': PAGE_AGENT }
  const result = await readPageSizes(
    db,
    {
      fetchPage: async (page) => {
        const response = await fetch(page, {
          headers,
          signal: AbortSignal.timeout(30_000),
        })
        const html = await response.text()
        return { status: response.status, html: html.slice(0, MAX_PAGE_BYTES) }
      },
      robots: async (origin) => {
        const response = await fetch(`${origin}/robots.txt`, {
          headers,
          signal: AbortSignal.timeout(30_000),
        })
        if (response.status === 404) return ''
        if (!response.ok)
          throw new Error(`robots.txt answered ${response.status}`)
        return response.text()
      },
      wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      now: () => new Date(),
    },
    PORTION,
  )
  console.log(`page sizes: ${JSON.stringify(result)}`)
  // A refusal is shown as a failed run, so that someone looks at it.
  if (result.stopped === 'refused') process.exitCode = 1
}

await main()
