// What the routes of `/api/plan-drafts` take from the Worker: the session, the database, the
// switch (`PLAN_DRAFTS`, a Worker variable: `on` only on the preview until the owner says), the
// key (`ANTHROPIC_API_KEY`, a secret), the generation objects (`PLAN_DRAFT_RUNS`) and the limiter
// of starts (`PLAN_DRAFTS_LIMITER`).
import { env } from 'cloudflare:workers'
import { userIdFromCookies } from '#/server/auth'
import { getDb } from '#/server/db'
import { secretOf } from '#/server/mail/ownerMail'
import { limiterOf } from '#/server/products/guard'
import { planDraftRunsOf } from './runs'
import type { PlanDraftsContext } from './api'
import type { PlanDraftRuns } from './runs'

/** The key of the Claude API; null when none is set. */
export function anthropicKey(): string | null {
  const key = secretOf(env.ANTHROPIC_API_KEY)
  return key === null || key.trim() === '' ? null : key.trim()
}

/** The switch is on and there is a key: the feature can run. */
export const planDraftsEnabled = (): boolean =>
  env.PLAN_DRAFTS === 'on' && anthropicKey() !== null

export const planDraftRuns = (): PlanDraftRuns | null =>
  planDraftRunsOf(env.PLAN_DRAFT_RUNS)

export async function planDraftsContextOf(
  request: Request,
): Promise<PlanDraftsContext> {
  const runs = planDraftRuns()
  return {
    userId: await userIdFromCookies(request.headers.get('cookie')),
    db: getDb(),
    enabled: planDraftsEnabled() && runs !== null,
    runs,
    limiter: limiterOf(env.PLAN_DRAFTS_LIMITER),
  }
}
