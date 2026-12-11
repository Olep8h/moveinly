// Reads the sizes a feed does not give from the products' pages: a portion of the queue per run,
// one page every three seconds, keeping to the shop's robots.txt, and stopping at the first sign
// that the shop does not want it (403, 429, a bot check). Only Bonami's pages are queued for now.
import { sizesFromBonamiPage } from './bonamiPage'
import { allowedByRobots } from './robots'
import { recordPage, takePending } from './store'
import type { ProjectsDb } from '#/server/projects/store'
import { PRODUCTION_ORIGIN } from '#/lib/site'

export const PAGE_AGENT = `moveinly-catalogue/1.0 (+${PRODUCTION_ORIGIN})`
/** Between two requests to a shop. */
export const PAGE_PAUSE_MS = 3000

export interface PageReading {
  fetchPage: (url: string) => Promise<{ status: number; html: string }>
  /** The shop's robots.txt; empty when it has none. */
  robots: (origin: string) => Promise<string>
  wait: (ms: number) => Promise<void>
  now: () => Date
}

const looksLikeBotCheck = (html: string) =>
  /captcha|challenge-platform|cf-challenge|are you a robot/i.test(html)

export async function readPageSizes(
  db: ProjectsDb,
  deps: PageReading,
  limit: number,
): Promise<{ read: number; stopped: 'done' | 'refused' }> {
  const pending = await takePending(db, limit, deps.now())
  const robots = new Map<string, string>()
  let read = 0
  let fetchedBefore = false
  for (const page of pending) {
    const url = new URL(page.url)
    let rules = robots.get(url.origin)
    if (rules === undefined) {
      rules = await deps.robots(url.origin)
      robots.set(url.origin, rules)
    }
    if (!allowedByRobots(rules, url.pathname + url.search, PAGE_AGENT)) {
      await recordPage(db, page.productId, { status: 'none', now: deps.now() })
      continue
    }
    if (fetchedBefore) await deps.wait(PAGE_PAUSE_MS)
    fetchedBefore = true
    let answer: { status: number; html: string }
    try {
      answer = await deps.fetchPage(page.url)
    } catch {
      await recordPage(db, page.productId, {
        status: 'failed',
        now: deps.now(),
      })
      continue
    }
    if (answer.status === 403 || answer.status === 429) {
      // The page steps aside (tried again later), so the next run does not stop on it again.
      await recordPage(db, page.productId, {
        status: 'failed',
        now: deps.now(),
      })
      return { read, stopped: 'refused' }
    }
    if (answer.status >= 400) {
      await recordPage(db, page.productId, {
        status: 'failed',
        now: deps.now(),
      })
      continue
    }
    const sizes = sizesFromBonamiPage(answer.html)
    if (!sizes && looksLikeBotCheck(answer.html)) {
      await recordPage(db, page.productId, {
        status: 'failed',
        now: deps.now(),
      })
      return { read, stopped: 'refused' }
    }
    read++
    await recordPage(
      db,
      page.productId,
      sizes
        ? { status: 'found', sizes, now: deps.now() }
        : { status: 'none', now: deps.now() },
    )
  }
  return { read, stopped: 'done' }
}
