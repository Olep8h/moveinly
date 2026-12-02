// When the nightly style scoring (B6, step 3) must fail its GitHub job, so that GitHub e-mails
// the owner: the same `Alert` and `healthSummary` as the catalogue import (importHealth.ts).
import type { Alert } from './importHealth'
import type { StyleRun } from './styleScores'

/** Failures up to this many are a few broken pictures, not a broken job. */
export const MAX_QUIET_FAILURES = 50

/**
 * The alerts of a night's style run:
 * - `failed`: the run threw (the model did not load, the database failed);
 * - `failures`: more pictures failed than were scored, and over `MAX_QUIET_FAILURES` of them
 *   (the pictures' host refuses us, or the model reads nothing).
 */
export function styleAlerts(input: {
  run?: StyleRun
  threw?: string
}): Alert[] {
  if (input.threw !== undefined)
    return [{ rule: 'failed', message: `the run threw: ${input.threw}` }]
  const run = input.run
  if (!run || run.failed <= run.scored || run.failed <= MAX_QUIET_FAILURES)
    return []
  return [
    {
      rule: 'failures',
      message: `${run.failed} pictures failed, ${run.scored} scored (and ${run.skipped} skipped)`,
    },
  ]
}
