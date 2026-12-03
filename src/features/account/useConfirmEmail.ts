import { useRef, useState } from 'react'
import { track } from '#/features/events/track'
import { useAuthAction } from './useAuthAction'
import { sendVerificationCode, verifyEmail } from './session'
import type { TurnstileHandle } from './useTurnstile'

/** Confirming an address with the code from the e-mail, and asking for the code again. */
export function useConfirmEmail(email: string, onDone: () => Promise<unknown>) {
  const [code, setCode] = useState('')
  const [wasResent, setWasResent] = useState(false)
  const turnstileRef = useRef<TurnstileHandle>(null)
  const { isBusy, failure, setFailure, run } = useAuthAction()

  const submit = async () => {
    const result = await run(() => verifyEmail(email, code))
    if (!result.ran) return
    if (result.failure) {
      setFailure(result.failure)
      return
    }
    // Signed in now (`onDone` asks the session again, which remembers the account): the account
    // could not be named before its address was confirmed, so both steps are counted here.
    await onDone()
    track('signed_up')
    track('email_confirmed')
  }

  const resend = async () => {
    // Sending e-mail needs the proof that a person is asking.
    const result = await run(async () =>
      sendVerificationCode(email, (await turnstileRef.current?.take()) ?? null),
    )
    if (!result.ran) return
    if (result.failure) setFailure(result.failure)
    else setWasResent(true)
  }

  return {
    code,
    setCode,
    isBusy,
    failure,
    wasResent,
    turnstileRef,
    submit,
    resend,
  }
}
