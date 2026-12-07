import handler from '@tanstack/react-start/server-entry'
import { env } from 'cloudflare:workers'

import { paraglideMiddleware } from './paraglide/server.js'
import { gateAdminRequest, noStoreWhenNotFound } from './server/admin/gate'
import { ownerIdsOf } from './server/admin/owner'
import { userIdFromCookies } from './server/auth'
import { getDb } from './server/db'
import { notCountedIds } from './server/events/notCounted'
import { imageStorage } from './server/images/storage'
import { runRetentionJob } from './server/retention'

// The Durable Object of a generation of "Plan from a picture" (binding `PLAN_DRAFT_RUNS`).
export { PlanDraftRun } from './server/planDrafts/PlanDraftRun'

export default {
  async fetch(request: Request): Promise<Response> {
    // The owner's pages are, to anyone else, a path that does not exist (src/server/admin/gate.ts).
    const req = await gateAdminRequest(request, {
      userIdOf: userIdFromCookies,
      ownerIds: ownerIdsOf(env.OWNER_USER_IDS),
    })
    return noStoreWhenNotFound(
      await paraglideMiddleware(req, () => handler.fetch(req)),
    )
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
