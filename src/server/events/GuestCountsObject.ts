// The Durable Object that counts the steps of visits without an account (SQLite-backed;
// `wrangler.jsonc`, binding `GUEST_COUNTS`), exported from the Worker's entry. A thin shell:
// everything it does is in `guestCounts.ts`.
import { DurableObject } from 'cloudflare:workers'
import { answerCountsObject } from './guestCounts'
import type { DurableObjectState } from 'cloudflare:workers'

export class GuestCounts extends DurableObject {
  constructor(ctx: DurableObjectState, objectEnv: unknown) {
    super(ctx, objectEnv)
  }

  fetch(request: Request): Promise<Response> {
    const { storage } = this.ctx
    return answerCountsObject(request, {
      get: (key) => storage.get(key),
      put: (key, value) => storage.put(key, value),
      delete: (keys) => storage.delete(keys),
      list: (options) => storage.list(options),
    })
  }
}
