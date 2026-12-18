import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { correctStyle, isCorrectable } from '#/domain'
import {
  SESSION_QUERY_KEY,
  fetchSession,
  retrySession,
} from '#/features/account/session'
import { noteStep } from '#/features/events/track'
import { GUEST_STEPS } from '#/server/events/guestSteps'
import { answersOf, currentStep, isLastStep } from './quizRun'
import { usePendingTasteRetry } from './usePendingTasteRetry'
import { useQuizRun } from './useQuizRun'
import { useTasteProfile } from './useTasteProfile'
import { useTasteSaving } from './useTasteSaving'
import type { TasteStyleId } from '#/domain'
import type { QuizRunState } from './quizRun'
import type { ShownResult } from './useTasteSaving'

export type StyleView =
  | { kind: 'loading' }
  | { kind: 'error'; reason: 'unavailable' | 'other-user' }
  | { kind: 'intro' }
  | { kind: 'round' }
  | { kind: 'result'; result: ShownResult }

/** Where the visitor chose to be; `auto` follows the stored profile. */
type Step = 'auto' | 'intro' | 'round' | 'result'

/** What the style page shows, and the actions behind its buttons. */
export function useStyleScreen(firstRound: readonly string[] | null = null) {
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
  const quiz = useQuizRun(firstRound)
  // Come from a guide page with its first round answered: straight on to the second.
  const [step, setStep] = useState<Step>(firstRound ? 'round' : 'auto')
  const { finished, send, correct, clear } = useTasteSaving(taste.save)
  /** The account an attempt (and its result) belongs to: set when it starts; null signed out. */
  const [owner, setOwner] = useState<string | null>(null)

  /** The step shown has its answer: a round by its number, the others by name. */
  const noteStepDone = () => {
    const shown = currentStep(quiz.run)
    const detail =
      shown.kind === 'round'
        ? GUEST_STEPS.quiz_round_done.at(shown.number - 1)
        : shown.kind
    if (detail) noteStep('quiz_round_done', detail)
  }

  const finish = async (run: QuizRunState) => {
    noteStepDone()
    noteStep('quiz_done')
    await send(answersOf(run), owner)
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

  // That attempt starts once it is known who takes it (as "Start" does), and counts its first round.
  const isFirstRoundTaken = useRef(false)
  useEffect(() => {
    if (firstRound === null || session.isPending || isFirstRoundTaken.current)
      return
    isFirstRoundTaken.current = true
    setOwner(user?.id ?? null)
    noteStep('quiz_started', 'guide')
    noteStep('quiz_round_done', GUEST_STEPS.quiz_round_done[0])
  }, [firstRound, session.isPending, user?.id])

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
        if (isLastStep(quiz.run)) return void finish(quiz.run)
        noteStepDone()
        quiz.next()
      },
      none: () => {
        const isLast = isLastStep(quiz.run)
        if (!isLast) noteStepDone()
        const cleared = quiz.none()
        if (isLast) void finish(cleared)
      },
    },
    headingRef,
    isKeptTasteWaiting,
    isSaving: finished?.save === 'saving' && step === 'round',
    start: () => {
      noteStep('quiz_started')
      setOwner(user?.id ?? null)
      quiz.restart()
      clear()
      setStep('round')
    },
    retrySave: () => {
      if (finished) void send(finished.answers, owner)
    },
    /** "More" or "Less" of a style in the result shown. */
    correct: (style: TasteStyleId, by: 1 | -1) => {
      if (view.kind !== 'result') return
      const { answers } = view.result
      if (!isCorrectable(answers)) return
      // A stored result becomes this page's own from the first correction on.
      const account = finished ? owner : (user?.id ?? null)
      setOwner(account)
      correct(correctStyle(answers, style, by), account)
      setStep('result')
    },
    retake: () => {
      clear()
      setStep('intro')
    },
    reload: () => window.location.reload(),
    refetch: () => void taste.refetch(),
  }
}
