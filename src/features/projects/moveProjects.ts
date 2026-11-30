// Projects of nobody (made before projects lived in an account) reach an account only when the
// person says so: they are claimed for it, then sent.
// Design: docs/superpowers/specs/2026-11-30-projects-under-account-design.md
import { claimProjects } from './ownedRepository'
import type { ProjectSync, SyncOutcome, SyncStateStore } from './cloud/sync'

/**
 * Makes the chosen projects of nobody the account's, then sends what the account does not have.
 * A project another account already holds is left as it is.
 */
export async function moveIntoAccount(
  work: { states: SyncStateStore; sync: Pick<ProjectSync, 'pushAll'> },
  ids: ReadonlyArray<string>,
  ownerId: string,
): Promise<SyncOutcome> {
  await claimProjects(work.states, ids, ownerId)
  return work.sync.pushAll()
}
