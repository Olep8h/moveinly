// The Durable Object of one generation (SQLite-backed; `wrangler.jsonc`), exported from the
// Worker's entry. A thin shell: everything it does is in `runObject.ts`.
import { DurableObject } from 'cloudflare:workers'
import { getDb } from '#/server/db'
import { anthropicKey, cachesInstructions } from './context'
import { answerRunObject, onRunAlarm } from './runObject'
import type { DurableObjectState } from 'cloudflare:workers'
import type { RunDeps, RunMemory } from './runObject'

export class PlanDraftRun extends DurableObject {
  private readonly memory: RunMemory = { live: null }

  constructor(ctx: DurableObjectState, objectEnv: unknown) {
    super(ctx, objectEnv)
  }

  private deps(): RunDeps {
    const { storage } = this.ctx
    return {
      storage: {
        get: (key) => storage.get(key),
        put: (key, value) => storage.put(key, value),
        deleteAll: () => storage.deleteAll(),
        setAlarm: (at) => storage.setAlarm(at),
        deleteAlarm: () => storage.deleteAlarm(),
      },
      db: getDb(),
      apiKey: anthropicKey(),
      fetch: (input, init) => fetch(input, init),
      cacheInstructions: cachesInstructions(),
      now: () => Date.now(),
      keep: (work) => this.ctx.waitUntil(work),
      log: (message, details) => console.log(message, JSON.stringify(details)),
    }
  }

  fetch(request: Request): Promise<Response> {
    return answerRunObject(request, this.deps(), this.memory)
  }

  alarm(): Promise<void> {
    return onRunAlarm(this.deps(), this.memory)
  }
}
