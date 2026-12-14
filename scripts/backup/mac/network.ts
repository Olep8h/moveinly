// A Mac that has just woken up has no network for a while: the job waits for it before it starts,
// rather than fail (and mail) every time the lid is opened.
import { setTimeout as sleep } from 'node:timers/promises'

const ATTEMPTS = 40
const PAUSE_MS = 15_000

/** True once `address` gives any answer at all; false after about ten minutes. */
export async function waitForNetwork(
  address: string,
  fetcher: typeof fetch = fetch,
  pause: (ms: number) => Promise<unknown> = sleep,
): Promise<boolean> {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      await fetcher(address, {
        method: 'HEAD',
        signal: AbortSignal.timeout(10_000),
      })
      return true
    } catch {
      if (attempt < ATTEMPTS) await pause(PAUSE_MS)
    }
  }
  return false
}
