import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { scoreQuiz } from '#/domain'
import { SESSION_QUERY_KEY, fetchSession } from '#/features/account/session'
import { answersOf } from './quizRun'
import { TasteUnavailableError } from './remote'
import { useQuizRun } from './useQuizRun'
import { useTasteProfile } from './useTasteProfile'
import type { TasteAnswers, TasteProfile } from '#/domain'

/** Whether the profile on the result screen is in the account. */
export type SaveState = 'saved' | 'saving' | 'failed' | 'other-user'

export interface ShownResult {
  answers: TasteAnswers
  profile: TasteProfile
  save: SaveState
}

export type StyleView =
  | { kind: 'loading' }
  | { kind: 'signed-out' }
  | { kind: 'error'; reason: 'unavailable' | 'other-user' }
  | { kind: 'intro' }
  | { kind: 'round' }
  | { kind: 'result'; result: ShownResult }

/** Where the visitor chose to be; `auto` follows the stored profile. */
type Step = 'auto' | 'intro' | 'round' | 'result'

const failureOf = (error: unknown): SaveState =>
  error instanceof TasteUnavailableError && error.reason === 'other-user'
    ? 'other-user'
    : 'failed'

/** What the style page shows, and the actions behind its buttons. */
export function useStyleScreen() {
  const session = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: fetchSession,
    staleTime: 60_000,
  })
  const user = session.data ?? null
  const taste = useTasteProfile(user?.id ?? null)
  const quiz = useQuizRun()
  const [step, setStep] = useState<Step>('auto')
  const [finished, setFinished] = useState<ShownResult | null>(null)

  const send = async (answers: TasteAnswers, profile: TasteProfile) => {
    setFinished({ answers, profile, save: 'saving' })
    try {
      await taste.save(answers)
      setFinished({ answers, profile, save: 'saved' })
    } catch (error) {
      setFinished({ answers, profile, save: failureOf(error) })
    }
  }

  const finish = async () => {
    // The profile is worked out here too, so that it can be shown even when it is not saved.
    const answers = answersOf(quiz.run)
    await send(answers, scoreQuiz(answers))
    setStep('result')
  }

  const view = ((): StyleView => {
    if (session.isPending) return { kind: 'loading' }
    if (user === null) return { kind: 'signed-out' }
    if (step === 'round') return { kind: 'round' }
    if (step === 'result' && finished)
      return { kind: 'result', result: finished }
    if (step === 'intro') return { kind: 'intro' }
    if (taste.isPending) return { kind: 'loading' }
    if (taste.error?.reason === 'signed-out') return { kind: 'signed-out' }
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

  return {
    view,
    quiz,
    isSaving: finished?.save === 'saving' && step === 'round',
    start: () => {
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
