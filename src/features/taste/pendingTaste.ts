// A quiz result taken without an account, kept for this tab's visit (`sessionStorage`), not for the
// next person at the same computer. It reaches an account only at a sign-in started from the
// result's own buttons (the claim), then it is forgotten; one of an older quiz is dropped.
// Design: docs/superpowers/specs/2026-11-30-projects-under-account-design.md ("The quiz signed out")
import { z } from 'zod'
import { QUIZ_VERSION, checkAnswers } from '#/domain'
import type { TasteAnswers } from '#/domain'
import type { StoredTaste } from '#/server/taste/store'

const PENDING_KEY = 'moveinly:pending-taste'
const CLAIM_KEY = 'moveinly:pending-taste-claim'

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const pendingSchema = z.object({
  quizVersion: z.number(),
  answers: z.unknown(),
})

/** Keeps the answers of a quiz taken signed out. Never throws (blocked storage keeps nothing). */
export function keepPendingTaste(
  storage: KeyValueStorage,
  answers: TasteAnswers,
): void {
  try {
    storage.setItem(
      PENDING_KEY,
      JSON.stringify({ quizVersion: QUIZ_VERSION, answers }),
    )
  } catch {
    // Blocked storage: the result is shown, and not kept.
  }
}

/** The result's "Create account" or "Sign in" was chosen: the next sign-in may take the result. Never throws. */
export function claimPendingTaste(storage: KeyValueStorage): void {
  try {
    storage.setItem(CLAIM_KEY, '1')
  } catch {
    // Blocked storage: nothing was kept either.
  }
}

function read(storage: KeyValueStorage): TasteAnswers | null {
  if (storage.getItem(CLAIM_KEY) === null) return null
  const text = storage.getItem(PENDING_KEY)
  if (text === null) return null
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return null
  }
  const parsed = pendingSchema.safeParse(json)
  if (!parsed.success || parsed.data.quizVersion !== QUIZ_VERSION) return null
  return checkAnswers(parsed.data.answers)
}

/**
 * The kept answers when the result's buttons claimed them and they are of the current quiz;
 * otherwise null. Either way both are forgotten: a result is offered to one sign-in only.
 */
export function takePendingTaste(
  storage: KeyValueStorage,
): TasteAnswers | null {
  try {
    return read(storage)
  } catch {
    return null
  } finally {
    try {
      storage.removeItem(PENDING_KEY)
      storage.removeItem(CLAIM_KEY)
    } catch {
      // Blocked storage holds nothing.
    }
  }
}

/**
 * At a sign-in: saves a claimed result with `save` (the account's `tasteOf(id).save`). Resolves to
 * what was stored, or null when there was nothing to save or saving failed: signing in goes on
 * either way, and the person can take the quiz again.
 */
export async function savePendingTaste(
  storage: KeyValueStorage,
  save: (answers: TasteAnswers) => Promise<StoredTaste>,
): Promise<StoredTaste | null> {
  const answers = takePendingTaste(storage)
  if (answers === null) return null
  try {
    return await save(answers)
  } catch {
    return null
  }
}
