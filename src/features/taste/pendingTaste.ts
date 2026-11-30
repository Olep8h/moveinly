// A quiz result taken without an account, kept for this tab's visit (`sessionStorage`), not for the
// next person at the same computer. It reaches an account only at a sign-in started from the
// result's own buttons: they lead to the account page with `keep=taste` in its address (the
// claim), so a later sign-in in the same tab, by anyone, never inherits it. Then it is forgotten;
// one of an older quiz is dropped.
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

function read(storage: KeyValueStorage): TasteAnswers | null {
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
 * The kept answers when they are of the current quiz; otherwise null. Either way they are
 * forgotten: a result is offered to one sign-in only.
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
    } catch {
      // Blocked storage holds nothing.
    }
  }
}

/**
 * At a sign-in: saves the kept result with `save` (the account's `tasteOf(id).save`) when the
 * account page was reached from the result's buttons (`claimed`: `keep=taste` in its address);
 * any other sign-in forgets it. Resolves to what was stored, or null when there was nothing to
 * save or saving failed: signing in goes on either way, and the person can take the quiz again.
 */
export async function savePendingTaste(
  storage: KeyValueStorage,
  claimed: boolean,
  save: (answers: TasteAnswers) => Promise<StoredTaste>,
): Promise<StoredTaste | null> {
  const answers = takePendingTaste(storage)
  if (answers === null || !claimed) return null
  try {
    return await save(answers)
  } catch {
    return null
  }
}
