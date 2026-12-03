// What the app uses from the Workers runtime, typed by hand: the file `wrangler types`
// generates declares the whole runtime globally, which clashes with the browser's types that
// the rest of the app is written against.
declare module 'cloudflare:workers' {
  /** Variables, secrets and bindings of the Worker. */
  export const env: Record<string, unknown>
  /** Keeps the Worker alive for `promise` after the answer is sent (the request's `ctx.waitUntil`). */
  export function waitUntil(promise: Promise<unknown>): void
}
