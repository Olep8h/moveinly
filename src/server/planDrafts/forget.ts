// Closing an account (or `DELETE /api/ai-access`) asks each of its generation objects to forget
// its answer at once, before the rows that name them go. One that cannot be told stops the removal
// (the request answers 503 and can be tried again), so no answer outlives the account's record.
import { generationKeysOf } from './generations'
import type { ProjectsDb } from '#/server/projects/store'
import type { PlanDraftRuns } from './runs'

export async function forgetDraftsOf(
  db: ProjectsDb,
  ownerId: string,
  runs: PlanDraftRuns | null,
): Promise<number> {
  const keys = await generationKeysOf(db, ownerId)
  if (keys.length === 0) return 0
  if (runs === null) throw new Error('no generation objects to tell')
  for (const key of keys)
    if (!(await runs.forget(key)))
      throw new Error('a generation object did not forget')
  return keys.length
}
