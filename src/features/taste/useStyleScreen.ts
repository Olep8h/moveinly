import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { scoreQuiz } from '#/domain'
import {
  SESSION_QUERY_KEY,
  fetchSession,
  retrySession,
} from '#/features/account/session'
import { noteStep } from '#/features/events/track'
import { GUEST_STEPS } from '#/server/events/guestSteps'
import { dropPendingTaste, keepPendingTaste } from './pendingTaste'
import { answersOf } from './quizRun'
import { TasteUnavailableError } from './remote'
import { usePendingTasteRetry } from './usePendingTasteRetry'
import { useQuizRun } from './useQuizRun'
import { useTasteProfile } from './useTasteProfile'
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

export type StyleView =
  | { kind: 'loading' }
  | { kind: 'error'; reason: 'unavailable' | 'other-user' }
  | { kind: 'intro' }
  | { kind: 'round' }
  | { kind: 'result'; result: ShownResult }

/** Where the visitor chose to be; `auto` follows the stored profile. */
type Step = 'auto' | 'intro' | 'round' | 'result'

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

/** What the style page shows, and the actions behind its buttons. */
export function useStyleScreen() {
  const session = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: fetchSession,
    retry: retrySession,
    staleTime: 60_000,
  })
  const user = session.data ?? null
  const taste = useTasteProfile(user?.id ?? null)
  /** A result kept signed out whose save at the sign-in failed: tried again, and said so. */
  const isKeptTasteWaiting = usePendingTasteRetry(
    user?.id ?? null,
    session.dataUpdatedAt,
  )
  const quiz = useQuizRun()
  const [step, setStep] = useState<Step>('auto')
  const [finished, setFinished] = useState<ShownResult | null>(null)
  /** The account an attempt (and its result) belongs to: set when it starts; null signed out. */
  const [owner, setOwner] = useState<string | null>(null)

  /** Signed out: the result waits in this tab for an account (see `pendingTaste`). */
  const keep = (answers: TasteAnswers, profile: TasteProfile) => {
    const storage = sessionStorageOrNull()
    if (storage) keepPendingTaste(storage, answers)
    setFinished({ answers, profile, save: 'signed-out' })
  }

  const send = async (answers: TasteAnswers, profile: TasteProfile) => {
    if (owner === null) return keep(answers, profile)
    setFinished({ answers, profile, save: 'saving' })
    try {
      await taste.save(answers, owner)
      // A result kept earlier and not saved yet is older than this one: it must not replace it.
      const storage = sessionStorageOrNull()
      if (storage) dropPendingTaste(storage)
      setFinished({ answers, profile, save: 'saved' })
    } catch (error) {
      const failure = failureOf(error)
      // The session ended meanwhile: kept here, as for anyone signed out.
      if (failure === 'signed-out') keep(answers, profile)
      else setFinished({ answers, profile, save: failure })
    }
  }

  /** The round shown has its answer (its number counts from one). */
  const noteRound = () => {
    const detail = GUEST_STEPS.quiz_round_done.at(quiz.run.round)
    if (detail) noteStep('quiz_round_done', detail)
  }

  const finish = async () => {
    noteRound()
    noteStep('quiz_done')
    // The profile is worked out here too, so that it can be shown even when it is not saved.
    const answers = answersOf(quiz.run)
    await send(answers, scoreQuiz(answers))
    setStep('result')
  }

  const view = ((): StyleView => {
    if (session.isPending) return { kind: 'loading' }
    const isAttempt = step === 'round' || step === 'result'
    // Someone else signed in meanwhile (another tab): this attempt is not theirs. A moment
    // without a session (the auth service did not answer) does not end it: saving says so.
    // An attempt taken signed out is nobody's: it is only ever kept, never saved, so it goes on.
    if (isAttempt && owner !== null && user !== null && user.id !== owner)
      return { kind: 'error', reason: 'other-user' }
    if (step === 'round') return { kind: 'round' }
    if (step === 'result' && finished)
      return { kind: 'result', result: finished }
    if (step === 'intro' || user === null) return { kind: 'intro' }
    if (taste.isPending) return { kind: 'loading' }
    // The service says nobody: the quiz is open to everyone.
    if (taste.error?.reason === 'signed-out') return { kind: 'intro' }
    if (taste.error) return { kind: 'error', reason: taste.error.reason }
    if (taste.taste)
      return {
        kind: 'result',
        result: {
          answers: taste.taste.answers,
          profile: taste.taste.profile,
          save: 'saved',
        },
      }
    return { kind: 'intro' }
  })()

  // Leaving the rounds (the result, or another account): the keyboard goes to the page's heading,
  // not to the top of the document with the button that was pressed.
  const headingRef = useRef<HTMLHeadingElement>(null)
  const previousKind = useRef(view.kind)
  useEffect(() => {
    if (previousKind.current === 'round' && view.kind !== 'round')
      headingRef.current?.focus()
    previousKind.current = view.kind
  }, [view.kind])

  return {
    view,
    quiz: {
      ...quiz,
      next: () => {
        noteRound()
        quiz.next()
      },
    },
    headingRef,
    isKeptTasteWaiting,
    isSaving: finished?.save === 'saving' && step === 'round',
    start: () => {
      noteStep('quiz_started')
      setOwner(user?.id ?? null)
      quiz.restart()
      setFinished(null)
      setStep('round')
    },
    finish: () => void finish(),
    retrySave: () => {
      if (finished) void send(finished.answers, finished.profile)
    },
    retake: () => {
      setFinished(null)
      setStep('intro')
    },
    reload: () => window.location.reload(),
    refetch: () => void taste.refetch(),
  }
}
