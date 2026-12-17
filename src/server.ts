import handler from '@tanstack/react-start/server-entry'
import { env, waitUntil } from 'cloudflare:workers'

import { paraglideMiddleware } from './paraglide/server.js'
import { gateAdminRequest, noStoreWhenNotFound } from './server/admin/gate'
import { ownerIdsOf } from './server/admin/owner'
import { userIdFromCookies } from './server/auth'
import { getDb } from './server/db'
import { guestCounterOf } from './server/events/guestCounts'
import { notCountedIds } from './server/events/notCounted'
import { createAnswerHold } from './server/holdAnswer'
import { imageStorage } from './server/images/storage'
import { runRetentionJob } from './server/retention'
import { siteSettings } from './server/site'
import type { SiteSettings } from './server/site'
import { legacyRedirect, siteFile, withIndexing } from './server/siteRequests'
import { PRERENDERED_ADDRESSES } from './lib/prerendered'
import { cn } from './lib/utils'
// The app's pages and API routes, loaded with the Worker. TanStack Start imports them on the first
// request, which then paid for it out of its 10 ms of CPU; a Worker's start has a second of its own
// (docs/plans/2026-12-17-worker-cold-start.md).
import './router'

interface AssetsBinding {
  fetch: (request: Request) => Promise<Response>
}

/**
 * A prerendered page's file, which the Worker serves itself (`assets.run_worker_first`), so that
 * it sees these requests to move a legacy host's visitors; null when there is no such file
 * (development, and the build's own prerendering, render the page instead).
 */
async function prerenderedFile(request: Request): Promise<Response | null> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null
  if (!PRERENDERED_ADDRESSES.includes(new URL(request.url).pathname))
    return null
  const assets = env.ASSETS as AssetsBinding | undefined
  if (!assets) return null
  const file = await assets.fetch(request)
  return file.status === 404 ? null : file
}

// The class merger builds its table on its first call (3 ms): here, not in the first request.
cn('')

// One per isolate: a visitor who leaves early must not break it for the next (holdAnswer.ts).
const holdAnswer = createAnswerHold(waitUntil)

async function answer(
  request: Request,
  settings: SiteSettings,
): Promise<Response> {
  const file = siteFile(request, settings) ?? (await prerenderedFile(request))
  if (file) return file
  // The owner's pages are, to anyone else, a path that does not exist (src/server/admin/gate.ts).
  const req = await gateAdminRequest(request, {
    userIdOf: userIdFromCookies,
    ownerIds: ownerIdsOf(env.OWNER_USER_IDS),
  })
  return noStoreWhenNotFound(
    await holdAnswer(
      new URL(req.url).pathname,
      paraglideMiddleware(req, () => handler.fetch(req)),
    ),
  )
}

// The Durable Object of a generation of "Plan from a picture" (binding `PLAN_DRAFT_RUNS`).
export { PlanDraftRun } from './server/planDrafts/PlanDraftRun'
// The one Durable Object that counts visits without an account (binding `GUEST_COUNTS`).
export { GuestCounts } from './server/events/GuestCountsObject'

export default {
  async fetch(request: Request): Promise<Response> {
    const settings = siteSettings()
    // An old address sends people on to the site's one address (src/server/siteRequests.ts).
    const url = new URL(request.url)
    const moved = legacyRedirect(url, settings, Date.now())
    if (moved) return moved
    return withIndexing(await answer(request, settings), url.pathname, settings)
  },
  // The nightly cron (`triggers` in `wrangler.jsonc`, production only): removes what is kept no longer.
  scheduled(
    _controller: unknown,
    _env: unknown,
    ctx: { waitUntil: (promise: Promise<unknown>) => void },
  ): void {
    ctx.waitUntil(
      runRetentionJob({
        db: getDb(),
        storage: imageStorage(),
        guestCounter: guestCounterOf(env.GUEST_COUNTS),
        now: new Date(),
        ownerIds: notCountedIds(
          ownerIdsOf(env.OWNER_USER_IDS),
          ownerIdsOf(env.FUNNEL_EXCLUDED_IDS),
        ),
        log: (message, details) =>
          console.log(message, JSON.stringify(details)),
      }),
    )
  },
}
