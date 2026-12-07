/** The steps of closing an account, each a request of its own. */
export interface CloseAccountSteps {
  /** Brings down everything the account has; 'done' when all of it is in this browser. */
  pull: () => Promise<string>
  /**
   * The account's projects in this browser that the account does not have as they are here
   * (never sent, changed, in conflict, with a problem): this browser holds their only copy.
   */
  unsent: () => Promise<string[]>
  removeTaste: () => Promise<void>
  /** The account's funnel events (`DELETE /api/events`). */
  removeEvents: () => Promise<void>
  /** The messages the account sent through the feedback form, with their screenshots. */
  removeFeedback: () => Promise<void>
  /** The request for "Plan from a picture" and its generations (`DELETE /api/ai-access`). */
  removeAiAccess: () => Promise<void>
  /** The account's settings row: the catalogue's market and the getting-started flags. */
  removeSettings: () => Promise<void>
  purge: () => Promise<unknown>
  /** null when the account was deleted, otherwise why not. */
  deleteAccount: () => Promise<unknown>
  /** The account's projects go from this browser too: they were the account's. */
  removeProjects: () => Promise<unknown>
  /** And the pictures of its plan readings kept here ("Plan from a picture"). */
  removePictures: () => Promise<unknown>
}

/** Closing stopped before anything was removed: these projects exist only in this browser. */
export class UnsentProjectsError extends Error {
  readonly ids: string[]
  constructor(ids: string[]) {
    super('projects not in the account')
    this.name = 'UnsentProjectsError'
    this.ids = ids
  }
}

/**
 * Closes an account in an order that never loses anything: first everything comes down, and
 * nothing goes while a project of this browser is not in the account (its only copy would go
 * with the account); then the taste profile, the funnel events, the feedback messages, the access
 * to "Plan from a picture" and the settings go, then the projects, then the account. A step that fails stops the rest (it rejects).
 */
export async function closeAccount(steps: CloseAccountSteps): Promise<void> {
  if ((await steps.pull()) !== 'done') throw new Error('not in step')
  const unsent = await steps.unsent()
  if (unsent.length > 0) throw new UnsentProjectsError(unsent)
  await steps.removeTaste()
  await steps.removeEvents()
  await steps.removeFeedback()
  await steps.removeAiAccess()
  await steps.removeSettings()
  await steps.purge()
  if ((await steps.deleteAccount()) !== null) throw new Error('not deleted')
  await steps.removeProjects()
  await steps.removePictures()
}

/** What the account page says when closing stopped: which projects hold it, or that it failed. */
export type CloseFailure =
  { kind: 'unsent'; ids: string[] } | { kind: 'failed' }

export function closeFailureOf(error: unknown): CloseFailure {
  return error instanceof UnsentProjectsError
    ? { kind: 'unsent', ids: error.ids }
    : { kind: 'failed' }
}
