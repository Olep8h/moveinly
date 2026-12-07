// Stands in for the Workers runtime in unit tests (see vitest.config.ts): tests set what they need.
export const env: Record<string, unknown> = {}

/** Work handed on after the answer: kept so a test can wait for it; a failure is nobody's. */
export const waitingFor: Promise<unknown>[] = []
export function waitUntil(promise: Promise<unknown>): void {
  promise.catch(() => undefined)
  waitingFor.push(promise)
}

/** The base class of a Durable Object: keeps what the runtime gives it. */
export abstract class DurableObject<TEnv = unknown> {
  protected ctx: unknown
  protected env: TEnv
  constructor(ctx: unknown, objectEnv: TEnv) {
    this.ctx = ctx
    this.env = objectEnv
  }
}
