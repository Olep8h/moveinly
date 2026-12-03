// The account's projects as a screen may show them: never "none" before the account's own
// projects have been taken in (see cloud/accountKnown.ts).

/** The browser has none of the account's projects and the account could not be asked. */
export class AccountUnreachableError extends Error {
  constructor() {
    super("The account's projects could not be fetched")
    this.name = 'AccountUnreachableError'
  }
}

/**
 * The account's projects in this browser, once they can be trusted: at once when the browser has
 * some (real data), else after the account's projects have been taken in now (`takeIn`: also when
 * they were before, since another tab may have taken them out). Rejects with
 * `AccountUnreachableError` when there are none here and they could not all be had.
 */
export async function knownProjects<T>(
  repository: { list: () => Promise<T[]> },
  takeIn: () => Promise<boolean>,
): Promise<T[]> {
  const here = await repository.list()
  if (here.length > 0) return here
  if (!(await takeIn())) throw new AccountUnreachableError()
  return repository.list()
}

/** How long a project already in this browser waits for the account's newer version. */
export const OPEN_PULL_WAIT_MS = 2500

/**
 * The project an editor is about to open: the newest version of the account first, but a copy
 * already here opens after `wait` even while the take-in goes on. One that is not here is "not
 * found" (null) only once the account's projects have been taken in and it is not among them
 * (`takeIn` itself gives up after a cap: then the account error).
 */
export async function projectToOpen<T>(
  id: string,
  steps: {
    get: (id: string) => Promise<T | null>
    takeIn: () => Promise<boolean>
    wait: () => Promise<void>
  },
): Promise<T | null> {
  const takenIn = steps.takeIn()
  await Promise.race([takenIn, steps.wait()])
  const here = await steps.get(id)
  if (here) return here
  const isIn = await takenIn
  const after = await steps.get(id)
  if (after) return after
  if (!isIn) throw new AccountUnreachableError()
  return null
}
