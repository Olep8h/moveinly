// What the owner's API routes hand to `api.ts`: who is asking, the secret, the database, the storage.
import { env } from 'cloudflare:workers'
import { userIdFromCookies } from '#/server/auth'
import { getDb } from '#/server/db'
import { guestCounterOf } from '#/server/events/guestCounts'
import { imageStorage } from '#/server/images/storage'
import { ownerIdsOf } from './owner'
import type { AdminContext } from './api'

export async function adminContextOf(request: Request): Promise<AdminContext> {
  return {
    userId: await userIdFromCookies(request.headers.get('cookie')),
    ownerIds: ownerIdsOf(env.OWNER_USER_IDS),
    funnelExcludedIds: ownerIdsOf(env.FUNNEL_EXCLUDED_IDS),
    db: getDb(),
    storage: imageStorage(),
    guestCounter: guestCounterOf(env.GUEST_COUNTS),
  }
}
