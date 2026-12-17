import { useEffect, useRef, useState } from 'react'
import { noteStep } from '#/features/events/track'
import { localizeHref } from '#/paraglide/runtime'
import { accountPath } from './nextPath'
import { useAuthAction } from './useAuthAction'
import {
  requestPasswordReset,
  signIn,
  signInWithGoogle,
  signUp,
  takeRedirectFailure,
} from './session'
import type { TurnstileHandle } from './useTurnstile'

export type SignInMode = 'sign-in' | 'sign-up'

/** Where the visitor is on the way to being signed in. */
export type SignInStep =
  | { kind: 'form' }
  /** A code was sent to this address; the account is confirmed with it. */
  | { kind: 'confirming'; email: string }
  /** A code was sent to this address; a new password is set with it. */
  | { kind: 'resetting'; email: string }

/**
 * Signing in and creating an account: the fields, the step the visitor is at, and the
 * requests behind the buttons. `onDone` is called once someone is signed in; `next` (a path of
 * this app), the claim of a kept quiz result (`keepTaste`) and the country as the reason for
 * coming (`isForCountry`) are kept through the trip to Google. `initialMode`: the form it opens on.
 */
export function useSignInForm(
  onDone: () => Promise<unknown>,
  next: string | null,
  keepTaste: boolean,
  initialMode: SignInMode = 'sign-in',
  isForCountry = false,
) {
  // Sent back from Google without being signed in: say why, once.
  const [redirectFailure] = useState(takeRedirectFailure)
  const [mode, setModeState] = useState<SignInMode>(initialMode)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [step, setStep] = useState<SignInStep>({ kind: 'form' })
  const [wasReset, setWasReset] = useState(false)
  const turnstileRef = useRef<TurnstileHandle>(null)
  const { isBusy, failure, setFailure, run } = useAuthAction()
  const isSignUp = mode === 'sign-up'
  useEffect(
    () => noteStep(isSignUp ? 'signup_viewed' : 'signin_viewed'),
    [isSignUp],
  )
  /** The proof that a person is at the form: one per request. */
  const proof = async () => (await turnstileRef.current?.take()) ?? null

  const submit = async () => {
    const address = email.trim()
    if (isSignUp) noteStep('signup_started', 'email')
    const result = await run(async () =>
      isSignUp
        ? signUp(
            name.trim() || address.split('@')[0],
            address,
            password,
            await proof(),
          )
        : signIn(address, password, await proof()),
    )
    if (!result.ran) return
    // A new account, or one whose address was never confirmed: the server has sent a code.
    if (
      (isSignUp && result.failure === null) ||
      result.failure === 'email-not-verified'
    )
      return setStep({ kind: 'confirming', email: address })
    if (result.failure) setFailure(result.failure)
    else await onDone()
  }

  const forgotPassword = async () => {
    const address = email.trim()
    // The address the code goes to is the one in the form.
    if (address === '') return setFailure('invalid-email')
    const result = await run(async () =>
      requestPasswordReset(address, await proof()),
    )
    if (!result.ran) return
    if (result.failure) setFailure(result.failure)
    else setStep({ kind: 'resetting', email: address })
  }

  const continueWithGoogle = async () => {
    noteStep('signup_started', 'google')
    // On success the browser leaves for Google; coming back here means it did not work.
    const result = await run(() =>
      // Google sends the browser to the address as it is, so it names the page's language.
      signInWithGoogle(
        localizeHref(accountPath(next, keepTaste, isForCountry)),
      ),
    )
    if (result.ran) setFailure(result.failure)
  }

  return {
    step,
    mode,
    isSignUp,
    setMode: (chosen: SignInMode) => {
      setModeState(chosen)
      setFailure(null)
    },
    name,
    setName,
    email,
    setEmail,
    password,
    setPassword,
    isBusy,
    failure,
    redirectFailure,
    wasReset,
    turnstileRef,
    submit,
    forgotPassword,
    continueWithGoogle,
    backToForm: () => setStep({ kind: 'form' }),
    /** The password was changed: back to the form, to sign in with the new one. */
    finishReset: () => {
      setStep({ kind: 'form' })
      setPassword('')
      setWasReset(true)
    },
  }
}
