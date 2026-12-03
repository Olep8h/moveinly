import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useQuery } from '@tanstack/react-query'
import { useLocation } from '@tanstack/react-router'
import { useSignedInState } from '#/features/account/useSignedInUser'
import { track } from '#/features/events/track'
import { buildInfo } from '#/lib/build'
import { getLocale } from '#/paraglide/runtime'
import { knownCountry } from './countries'
import { DRAFT_FIELDS, checkScreenshot, validateFeedback } from './draft'
import { fetchFeedbackContext, sendFeedback } from './remote'
import { sentContext } from './sentContext'
import { useViewport } from './useViewport'
import type { TurnstileHandle } from '#/features/account/useTurnstile'
import type { Topic } from '#/server/feedback/schema'
import type { DraftErrors, DraftField, ScreenshotCheck } from './draft'
import type { SendResult } from './remote'

export type FeedbackPhase =
  | { kind: 'editing' }
  | { kind: 'sending' }
  /** Not sent; the text stays and "Try again" sends it again. */
  | { kind: 'failed'; reason: Exclude<SendResult, 'ok' | 'too-large'> }
  | { kind: 'sent'; replyTo: string | null }

/** The ids of the form's fields, for labels, descriptions and the focus. */
export type FieldIds = Record<DraftField | 'screenshot', string>

const CONTEXT_QUERY_KEY = ['feedback-context'] as const

/**
 * One feedback form: what is typed, checked by the server's rules before it is sent, the
 * sending and its outcome. The reply address starts as the account's (a guest types one), the
 * country as the visitor's, until the person changes them.
 */
export function useFeedbackForm(initialTopic: Topic | null) {
  const session = useSignedInState()
  const who = session.user ? 'account' : 'guest'
  const location = useLocation({ select: (place) => place.pathname })
  const viewport = useViewport()
  const locale = getLocale()

  const [topic, setTopicState] = useState<Topic | null>(initialTopic)
  const [message, setMessageState] = useState('')
  const [shops, setShopsState] = useState('')
  /** Null until the person picks one: then the visitor's country stands. */
  const [chosenCountry, setChosenCountry] = useState<string | null>(null)
  /** Null until the person types: then the account's address stands. */
  const [typedReply, setTypedReply] = useState<string | null>(null)
  const [screenshot, setScreenshotState] = useState<File | null>(null)
  const [screenshotError, setScreenshotError] = useState<Exclude<
    ScreenshotCheck,
    'ok'
  > | null>(null)
  const [errors, setErrors] = useState<DraftErrors>({})
  const [phase, setPhase] = useState<FeedbackPhase>({ kind: 'editing' })
  const turnstileRef = useRef<TurnstileHandle>(null)
  const isSending = useRef(false)

  const context = useQuery({
    queryKey: CONTEXT_QUERY_KEY,
    queryFn: fetchFeedbackContext,
    staleTime: Infinity,
    enabled: topic === 'country',
  })
  const preselected = knownCountry(context.data?.country)
  const country = chosenCountry ?? preselected ?? ''
  const replyEmail = typedReply ?? session.user?.email ?? ''

  const base = useId()
  const ids: FieldIds = {
    topic: `${base}-topic`,
    country: `${base}-country`,
    shops: `${base}-shops`,
    message: `${base}-message`,
    replyEmail: `${base}-reply`,
    screenshot: `${base}-screenshot`,
  }

  const sent = sentContext({
    path: location,
    locale: locale === 'cs' ? 'cs' : 'en',
    width: viewport?.width ?? 0,
    height: viewport?.height ?? 0,
    dpr: viewport?.dpr ?? 1,
    build: buildInfo(),
  })

  const clearError = (field: DraftField) =>
    setErrors((current) => {
      if (current[field] === undefined) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  const setTopic = (next: Topic) => {
    setTopicState(next)
    clearError('topic')
  }
  const setCountry = (next: string) => {
    setChosenCountry(next)
    clearError('country')
  }
  const setShops = (next: string) => {
    setShopsState(next)
    clearError('shops')
  }
  const setMessage = (next: string) => {
    setMessageState(next)
    clearError('message')
  }
  const setReplyEmail = (next: string) => {
    setTypedReply(next)
    clearError('replyEmail')
  }
  const setScreenshot = (file: File | null) => {
    if (file === null) {
      setScreenshotState(null)
      setScreenshotError(null)
      return
    }
    const check = checkScreenshot(file)
    setScreenshotError(check === 'ok' ? null : check)
    setScreenshotState(check === 'ok' ? file : null)
  }

  /** The first field with an error takes the focus (a topic: the picked card, else the first). */
  const focusFirst = (found: DraftErrors) => {
    const field = DRAFT_FIELDS.find((name) => found[name] !== undefined)
    if (field === undefined) return
    const element =
      field === 'topic'
        ? document.querySelector<HTMLInputElement>(
            `[name="${CSS.escape(ids.topic)}"]`,
          )
        : document.getElementById(ids[field])
    element?.focus()
  }

  const submit = async () => {
    if (isSending.current) return
    const draft = { topic, country, shops, message, replyEmail }
    const checked = validateFeedback(draft, sent.data, who)
    if (!checked.ok) {
      setErrors(checked.errors)
      focusFirst(checked.errors)
      return
    }
    if (screenshotError !== null) {
      document.getElementById(ids.screenshot)?.focus()
      return
    }
    setErrors({})
    isSending.current = true
    setPhase({ kind: 'sending' })
    try {
      const token =
        who === 'guest' ? ((await turnstileRef.current?.take()) ?? null) : null
      const result = await sendFeedback({
        data: checked.data,
        screenshot,
        token,
      })
      if (result === 'ok') {
        // The funnel's step (nothing is sent for a guest).
        track('feedback_sent')
        setPhase({ kind: 'sent', replyTo: checked.data.replyEmail ?? null })
      } else if (result === 'too-large') {
        setScreenshotError('too-large')
        setPhase({ kind: 'editing' })
        document.getElementById(ids.screenshot)?.focus()
      } else setPhase({ kind: 'failed', reason: result })
    } finally {
      isSending.current = false
    }
  }

  /** "Send another": a fresh message; the topic and the reply address stay. */
  const startAnother = () => {
    // The form is back first; then its topic takes the focus the thank-you had.
    flushSync(() => {
      setMessageState('')
      setShopsState('')
      setScreenshotState(null)
      setScreenshotError(null)
      setErrors({})
      setPhase({ kind: 'editing' })
    })
    const radios = Array.from(
      document.querySelectorAll<HTMLInputElement>(
        `[name="${CSS.escape(ids.topic)}"]`,
      ),
    )
    const topicRadio = radios.find((radio) => radio.checked) ?? radios.at(0)
    topicRadio?.focus()
  }

  return {
    isPending: session.isPending,
    isGuest: who === 'guest',
    ids,
    topic,
    setTopic,
    country,
    /** The country came from where the visitor is, and is still that one. */
    isCountryPreselected: chosenCountry === null && preselected !== null,
    setCountry,
    shops,
    setShops,
    message,
    setMessage,
    replyEmail,
    setReplyEmail,
    screenshot,
    screenshotError,
    setScreenshot,
    errors,
    phase,
    sentRows: sent.rows,
    turnstileRef,
    submit,
    startAnother,
  }
}

export type FeedbackFormState = ReturnType<typeof useFeedbackForm>
