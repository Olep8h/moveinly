/** The steps of closing an account, each a request of its own. */
export interface CloseAccountSteps {
  /** Brings down everything the account has; 'done' when all of it is in this browser. */
  pull: () => Promise<string>
  removeTaste: () => Promise<void>
  /** The account's settings (the catalogue's market). */
  removeSettings: () => Promise<void>
  purge: () => Promise<unknown>
  /** null when the account was deleted, otherwise why not. */
  deleteAccount: () => Promise<unknown>
  /** The account's projects go from this browser too: they were the account's. */
  removeProjects: () => Promise<unknown>
}

/**
 * Closes an account in an order that never loses anything: first everything comes down, then the
 * taste profile and the settings go, then the projects, then the account. A step that fails stops the rest (it rejects).
 */
export async function closeAccount(steps: CloseAccountSteps): Promise<void> {
  if ((await steps.pull()) !== 'done') throw new Error('not in step')
  await steps.removeTaste()
  await steps.removeSettings()
  await steps.purge()
  if ((await steps.deleteAccount()) !== null) throw new Error('not deleted')
  await steps.removeProjects()
}
