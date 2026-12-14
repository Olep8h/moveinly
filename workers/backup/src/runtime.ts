// The parts of the Workers runtime the backup Worker uses, typed by hand as the app does
// (src/server/cloudflare.d.ts): the generated runtime types would clash with the browser's.
// Signatures as `wrangler types` gives them for compatibility date 2026-12-11.

/** `ctx.container` of a Durable Object with a container (scheduling policy `durable_object`). */
export interface ContainerHandle {
  readonly running: boolean
  /** The images of wrangler.jsonc's `containers[].images`, by name. */
  readonly images: Record<string, string>
  start: (options: {
    image: string
    entrypoint?: string[]
    enableInternet?: boolean
    env?: Record<string, string>
    instance?:
      | 'lite'
      | 'basic'
      | 'standard-1'
      | 'standard-2'
      | 'standard-3'
      | 'standard-4'
  }) => void
  /** Resolves when the main process exits with 0; rejects with `exitCode` on another code. */
  monitor: () => Promise<void>
  setInactivityTimeout: (durationMs: number) => Promise<void>
}

declare module 'cloudflare:workers' {
  interface DurableObjectState {
    container?: ContainerHandle
  }
}

export interface DurableObjectStub {
  fetch: (input: string, init?: RequestInit) => Promise<Response>
}

export interface DurableObjectNamespace {
  idFromName: (name: string) => unknown
  get: (id: unknown) => DurableObjectStub
}

export interface ExecutionContext {
  waitUntil: (promise: Promise<unknown>) => void
}

/** Variables (wrangler.jsonc) and secrets (`wrangler secret put`) of the backup Worker. */
export interface BackupEnv {
  BACKUP_RUN: DurableObjectNamespace
  [name: string]: unknown
}
