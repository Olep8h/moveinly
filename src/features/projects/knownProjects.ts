// The account's projects as a screen may show them: never "none" before the account's own
// projects are known on this page (see cloud/accountKnown.ts).
import type { PullOutcome } from './cloud/sync'

/** The browser has none of the account's projects and the account could not be asked. */
export class AccountUnreachableError extends Error {
  constructor() {
    super("The account's projects could not be fetched")
    this.name = 'AccountUnreachableError'
  }
}

/**
 * The account's projects in this browser, once they can be trusted: at once when the browser has
 * some (real data), else after the account's projects are known. Rejects with
 * `AccountUnreachableError` when there are none here and the account could not be asked.
 */
export async function knownProjects<T>(
  repository: { list: () => Promise<T[]> },
  ensureKnown: () => Promise<boolean>,
): Promise<T[]> {
  const here = await repository.list()
  if (here.length > 0) return here
  if (!(await ensureKnown())) throw new AccountUnreachableError()
  return repository.list()
}

/** How long a project already in this browser waits for the account's newer version. */
export const OPEN_PULL_WAIT_MS = 2500

/**
 * The project an editor is about to open: the newest version of the account first, but a copy
 * already here opens after `wait` even while the pull goes on. One that is not here is "not
 * found" (null) only once the pull has finished and the account has no such project.
 */
export async function projectToOpen<T>(
  id: string,
  steps: {
    get: (id: string) => Promise<T | null>
    pull: () => Promise<PullOutcome>
    wait: () => Promise<void>
  },
): Promise<T | null> {
  const pulled = steps.pull()
  await Promise.race([pulled, steps.wait()])
  const here = await steps.get(id)
  if (here) return here
  const outcome = await pulled
  const after = await steps.get(id)
  if (after) return after
  if (outcome === 'offline') throw new AccountUnreachableError()
  return null
}
