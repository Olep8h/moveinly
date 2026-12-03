// Stands in for the Workers runtime in unit tests (see vitest.config.ts): tests set what they need.
export const env: Record<string, unknown> = {}

/** Work after the answer: in tests it just runs, and a failure is nobody's. */
export function waitUntil(promise: Promise<unknown>): void {
  promise.catch(() => undefined)
}
