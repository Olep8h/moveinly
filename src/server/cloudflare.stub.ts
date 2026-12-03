// Stands in for the Workers runtime in unit tests (see vitest.config.ts): tests set what they need.
export const env: Record<string, unknown> = {}

/** Work handed on after the answer: kept so a test can wait for it. */
export const waitingFor: Promise<unknown>[] = []
export function waitUntil(promise: Promise<unknown>): void {
  waitingFor.push(promise)
}
