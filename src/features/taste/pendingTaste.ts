// A quiz result taken without an account, kept for this tab's visit (`sessionStorage`), not for the
// next person at the same computer. It reaches an account only at a sign-in started from the
// result's own buttons: they lead to the account page with `keep=taste` in its address (the
// claim), so a later sign-in in the same tab, by anyone, never inherits it. Then it is forgotten;
// one of an older quiz is dropped. If saving fails it stays, for that account only, and is tried
// again at the next check of who is signed in.
// Design: docs/superpowers/specs/2026-11-30-projects-under-account-design.md ("The quiz signed out")
import { z } from 'zod'
import { QUIZ_VERSION, checkAnswers } from '#/domain'
import type { TasteAnswers } from '#/domain'
import type { StoredTaste } from '#/server/taste/store'

const PENDING_KEY = 'moveinly:pending-taste'

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const pendingSchema = z.object({
  quizVersion: z.number(),
  answers: z.unknown(),
  /** The account a claimed result is for, once saving it there failed: it is tried again. */
  ownerId: z.string().optional(),
})

interface Pending {
  answers: TasteAnswers
  ownerId?: string
}

/** Keeps the answers of a quiz taken signed out. Never throws (blocked storage keeps nothing). */
export function keepPendingTaste(
  storage: KeyValueStorage,
  answers: TasteAnswers,
): void {
  write(storage, { answers })
}

function write(storage: KeyValueStorage, pending: Pending): void {
  try {
    storage.setItem(
      PENDING_KEY,
      JSON.stringify({ quizVersion: QUIZ_VERSION, ...pending }),
    )
  } catch {
    // Blocked storage: the result is shown, and not kept.
  }
}

function forget(storage: KeyValueStorage): void {
  try {
    storage.removeItem(PENDING_KEY)
  } catch {
    // Blocked storage holds nothing.
  }
}

/** The kept result of the current quiz, or null; anything else that is kept is dropped. Never throws. */
function read(storage: KeyValueStorage): Pending | null {
  let text: string | null
  try {
    text = storage.getItem(PENDING_KEY)
  } catch {
    return null
  }
  if (text === null) return null
  let json: unknown = null
  try {
    json = JSON.parse(text)
  } catch {
    // Not ours: dropped below.
  }
  const parsed = pendingSchema.safeParse(json)
  const answers =
    parsed.success && parsed.data.quizVersion === QUIZ_VERSION
      ? checkAnswers(parsed.data.answers)
      : null
  if (!parsed.success || answers === null) {
    forget(storage)
    return null
  }
  return { answers, ownerId: parsed.data.ownerId }
}

export type PendingTasteOutcome =
  | { kind: 'none' }
  | { kind: 'saved'; taste: StoredTaste }
  /** Saving failed: the result stays, for this account, and is tried again (see `retryPendingTaste`). */
  | { kind: 'failed' }

/**
 * How long a save may take before it counts as failed: the account page waits for it before it
 * shows the account or goes on to `next`, so a request that never answers must not hold it.
 */
export const PENDING_TASTE_SAVE_TIMEOUT_MS = 8_000

/** `promise`, or a rejection once `ms` have passed without an answer. */
async function withinTime<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), ms)
  })
  try {
    return await Promise.race([promise, late])
  } finally {
    clearTimeout(timer)
  }
}

async function saveFor(
  storage: KeyValueStorage,
  pending: Pending,
  userId: string,
  save: (answers: TasteAnswers) => Promise<StoredTaste>,
): Promise<PendingTasteOutcome> {
  try {
    const taste = await withinTime(
      save(pending.answers),
      PENDING_TASTE_SAVE_TIMEOUT_MS,
    )
    forget(storage)
    return { kind: 'saved', taste }
  } catch {
    // Failed or too slow. Kept, and now this account's only: a sign-in by anyone else drops it.
    write(storage, { answers: pending.answers, ownerId: userId })
    return { kind: 'failed' }
  }
}

/**
 * At a sign-in of `userId`: saves the kept result with `save` (the account's `tasteOf(id).save`)
 * when the account page was reached from the result's buttons (`claimed`: `keep=taste` in its
 * address), or when it was claimed for this account before and saving failed then. Any other
 * sign-in forgets it. A failed save keeps it for this account, to be tried again; signing in goes
 * on either way.
 */
export async function savePendingTaste(
  storage: KeyValueStorage,
  userId: string,
  claimed: boolean,
  save: (answers: TasteAnswers) => Promise<StoredTaste>,
): Promise<PendingTasteOutcome> {
  const pending = read(storage)
  if (pending === null) return { kind: 'none' }
  const isFor =
    pending.ownerId === undefined ? claimed : pending.ownerId === userId
  if (!isFor) {
    forget(storage)
    return { kind: 'none' }
  }
  return saveFor(storage, pending, userId, save)
}

/**
 * At a later check of who is signed in (not a sign-in): tries again a result claimed for `userId`
 * whose save failed. One claimed for another account is dropped; one nobody claimed yet is left
 * alone (its own buttons may still claim it).
 */
export async function retryPendingTaste(
  storage: KeyValueStorage,
  userId: string,
  save: (answers: TasteAnswers) => Promise<StoredTaste>,
): Promise<PendingTasteOutcome> {
  const pending = read(storage)
  if (pending?.ownerId === undefined) return { kind: 'none' }
  if (pending.ownerId !== userId) {
    forget(storage)
    return { kind: 'none' }
  }
  return saveFor(storage, pending, userId, save)
}

/** Forgets a kept result: a newer one was saved to the account. Never throws. */
export function dropPendingTaste(storage: KeyValueStorage): void {
  forget(storage)
}

/** True while a result claimed for `userId` waits to be saved: the style page says so. Never throws. */
export function isPendingTasteWaiting(
  storage: KeyValueStorage,
  userId: string,
): boolean {
  return read(storage)?.ownerId === userId
}
