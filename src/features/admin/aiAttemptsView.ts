// What the owner's log of attempts shows: whether an attempt was charged, how long it took, why it
// did not end in a draft, its warnings grouped, and the accounts to filter by. Pure.
import type { GenerationStatus } from '#/server/planDrafts/limits'
import type { AdminAttempt } from './aiAttemptsRemote'

export type Charged = 'yes' | 'no' | 'pending'

/**
 * Charged (the attempt counted and the call was paid): done and failed. Given back: refunded (the
 * model never started) and lost (never finished). A running one is not known yet.
 */
export const CHARGED: Record<GenerationStatus, Charged> = {
  running: 'pending',
  done: 'yes',
  failed: 'yes',
  refunded: 'no',
  lost: 'no',
}

/**
 * Whole seconds from the start to the end; null while running, and for a lost one (its end is
 * when the sweep noticed it, not when it stopped).
 */
export function durationSecondsOf(
  attempt: Pick<AdminAttempt, 'status' | 'startedAt' | 'finishedAt'>,
): number | null {
  if (attempt.status === 'running' || attempt.status === 'lost') return null
  if (attempt.finishedAt === null) return null
  const ms = Date.parse(attempt.finishedAt) - Date.parse(attempt.startedAt)
  return Number.isFinite(ms) ? Math.max(0, Math.round(ms / 1000)) : null
}

/**
 * Why an attempt did not end in a draft: the server's code for a failed, refunded or lost one;
 * null for a done one and one still running (nothing to explain), and when the row has none.
 */
export function reasonOf(
  attempt: Pick<AdminAttempt, 'status' | 'error'>,
): string | null {
  if (attempt.status === 'done' || attempt.status === 'running') return null
  return attempt.error === '' ? null : attempt.error
}

/** Each code once, in the order first seen, with how many times it came. */
export function warningGroupsOf(
  codes: readonly string[],
): Array<{ code: string; count: number }> {
  const groups = new Map<string, number>()
  for (const code of codes) groups.set(code, (groups.get(code) ?? 0) + 1)
  return [...groups].map(([code, count]) => ({ code, count }))
}

export interface AccountOption {
  ownerId: string
  label: string
}

/**
 * The accounts of the access list by address, and the one in the address when it is not among
 * them (named by its id), so the select always shows what is filtered.
 */
export function accountOptionsOf(
  accounts: ReadonlyArray<{ ownerId: string; email: string }>,
  current: string | null,
): AccountOption[] {
  const options = accounts
    .map((account) => ({ ownerId: account.ownerId, label: account.email }))
    .sort((a, b) => a.label.localeCompare(b.label))
  if (current !== null && !options.some((o) => o.ownerId === current))
    options.push({ ownerId: current, label: current })
  return options
}

/** Who made an attempt, as the log names them. */
export type AttemptAccount =
  | { kind: 'email'; email: string }
  | { kind: 'id'; ownerId: string }
  | { kind: 'closed' }

export function attemptAccountOf(
  attempt: Pick<AdminAttempt, 'ownerId' | 'email'>,
): AttemptAccount {
  if (attempt.ownerId === null) return { kind: 'closed' }
  if (attempt.email === null) return { kind: 'id', ownerId: attempt.ownerId }
  return { kind: 'email', email: attempt.email }
}
