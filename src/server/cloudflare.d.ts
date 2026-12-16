// What the app uses from the Workers runtime, typed by hand: the file `wrangler types`
// generates declares the whole runtime globally, which clashes with the browser's types that
// the rest of the app is written against.
declare module 'cloudflare:workers' {
  /** Variables, secrets and bindings of the Worker. */
  export const env: Record<string, unknown>
  /** Keeps the Worker alive for `promise` after the answer is sent (the request's `ctx.waitUntil`). */
  export function waitUntil(promise: Promise<unknown>): void

  /** A Durable Object's storage, as far as the app uses it (the key-value API; SQLite-backed). */
  export interface DurableObjectStorage {
    get: <T>(key: string) => Promise<T | undefined>
    put: (key: string, value: unknown) => Promise<void>
    delete: (keys: string[]) => Promise<number>
    list: <T>(options: { prefix: string }) => Promise<Map<string, T>>
    deleteAll: () => Promise<void>
    setAlarm: (scheduledTime: number | Date) => Promise<void>
    deleteAlarm: () => Promise<void>
  }

  export interface DurableObjectState {
    storage: DurableObjectStorage
    waitUntil: (promise: Promise<unknown>) => void
  }

  /** The base class of a Durable Object. */
  export abstract class DurableObject<TEnv = unknown> {
    protected ctx: DurableObjectState
    protected env: TEnv
    constructor(ctx: DurableObjectState, env: TEnv)
  }
}
