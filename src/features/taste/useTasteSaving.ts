import { useEffect, useRef, useState } from 'react'
import { dropPendingTaste, keepPendingTaste } from './pendingTaste'
import { TasteUnavailableError } from './remote'
import { scoreQuiz } from '#/domain'
import type { TasteAnswers, TasteProfile } from '#/domain'

/**
 * Whether the profile on the result screen is in the account. `signed-out`: nobody is signed in,
 * so it is kept in this tab (`pendingTaste`) until an account is made or signed in to.
 */
export type SaveState =
  'saved' | 'saving' | 'failed' | 'other-user' | 'signed-out'

export interface ShownResult {
  answers: TasteAnswers
  profile: TasteProfile
  save: SaveState
}

/** A row of presses on "More" goes out as one save. */
const CORRECTION_PAUSE_MS = 500

const failureOf = (error: unknown): SaveState =>
  error instanceof TasteUnavailableError &&
  (error.reason === 'other-user' || error.reason === 'signed-out')
    ? error.reason
    : 'failed'

/** `sessionStorage`, or null where it is blocked. */
function sessionStorageOrNull(): Storage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

/**
 * The result on the screen and its way to the account `owner` named with each save (null: signed
 * out, kept in this tab). The profile is worked out here too, so that it is shown even when it is
 * not saved. Saves go one after another, and only the latest one decides what is said.
 */
export function useTasteSaving(
  saveToAccount: (answers: TasteAnswers, owner: string) => Promise<unknown>,
) {
  const [finished, setFinished] = useState<ShownResult | null>(null)
  const latest = useRef(0)
  const tail = useRef<Promise<unknown>>(Promise.resolve())
  const waiting = useRef<{ timer: number; run: () => void } | null>(null)

  const show = (answers: TasteAnswers, save: SaveState) =>
    setFinished({ answers, profile: scoreQuiz(answers), save })

  const keep = (answers: TasteAnswers) => {
    const storage = sessionStorageOrNull()
    if (storage) keepPendingTaste(storage, answers)
    show(answers, 'signed-out')
  }

  const send = async (answers: TasteAnswers, owner: string | null) => {
    latest.current += 1
    const attempt = latest.current
    if (owner === null) return keep(answers)
    show(answers, 'saving')
    const request = tail.current.then(() => saveToAccount(answers, owner))
    tail.current = request.catch(() => undefined)
    try {
      await request
      if (attempt !== latest.current) return
      // A result kept earlier and not saved yet is older than this one: it must not replace it.
      const storage = sessionStorageOrNull()
      if (storage) dropPendingTaste(storage)
      show(answers, 'saved')
    } catch (error) {
      if (attempt !== latest.current) return
      const failure = failureOf(error)
      // The session ended meanwhile: kept here, as for anyone signed out.
      if (failure === 'signed-out') keep(answers)
      else show(answers, failure)
    }
  }

  const flush = () => {
    const held = waiting.current
    if (held === null) return
    window.clearTimeout(held.timer)
    waiting.current = null
    held.run()
  }

  /** Shows the corrected answers at once and saves them when the presses pause. */
  const correct = (answers: TasteAnswers, owner: string | null) => {
    if (waiting.current) window.clearTimeout(waiting.current.timer)
    waiting.current = null
    if (owner === null) return void send(answers, null)
    // An earlier save that answers now no longer speaks for what is shown.
    latest.current += 1
    show(answers, 'saving')
    const run = () => void send(answers, owner)
    waiting.current = {
      timer: window.setTimeout(flush, CORRECTION_PAUSE_MS),
      run,
    }
  }

  // Leaving within the pause must not lose the last correction.
  const flushRef = useRef(flush)
  useEffect(() => {
    flushRef.current = flush
  })
  useEffect(() => {
    const leave = () => flushRef.current()
    window.addEventListener('pagehide', leave)
    return () => {
      window.removeEventListener('pagehide', leave)
      leave()
    }
  }, [])

  return { finished, send, correct, clear: () => setFinished(null) }
}
