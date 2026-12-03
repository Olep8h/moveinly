import handler from '@tanstack/react-start/server-entry'
import { env } from 'cloudflare:workers'

import { paraglideMiddleware } from './paraglide/server.js'
import { gateAdminRequest, noStoreWhenNotFound } from './server/admin/gate'
import { ownerIdsOf } from './server/admin/owner'
import { userIdFromCookies } from './server/auth'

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
}
