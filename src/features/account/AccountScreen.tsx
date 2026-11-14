import { useId, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { m } from '#/paraglide/messages'
import { resetAccountSync } from '#/features/projects/cloud/accountSync'
import { resetPushSession } from '#/features/projects/cloud/pushToAccount'
import { AccountManage } from './AccountManage'
import { Turnstile } from './Turnstile'
import type { TurnstileHandle } from './Turnstile'
import {
  SESSION_QUERY_KEY,
  completeRedirectSignIn,
  fetchSession,
  requestPasswordReset,
  resetPassword,
  sendVerificationCode,
  signIn,
  signInWithGoogle,
  signOut,
  signUp,
  takeRedirectFailure,
  verifyEmail,
} from './session'
import type { AuthFailure } from './session'
import type { FormEvent } from 'react'

const MIN_PASSWORD_LENGTH = 8

const FAILURE_TEXT: Record<AuthFailure, () => string> = {
  'wrong-credentials': m.account_error_wrong_credentials,
  'email-taken': m.account_error_email_taken,
  'weak-password': m.account_error_weak_password,
  'invalid-email': m.account_error_invalid_email,
  'email-not-verified': m.account_error_not_verified,
  'wrong-code': m.account_error_wrong_code,
  'not-checked': m.account_error_not_checked,
  'slow-down': m.account_error_slow_down,
  unavailable: m.account_error_unavailable,
}

/** Signing in, creating an account and signing out. An account is optional: it keeps projects on every device. */
export function AccountScreen() {
  const queryClient = useQueryClient()
  const session = useQuery({
    queryKey: SESSION_QUERY_KEY,
    // Back from Google: the one-time token in the address becomes the session first.
    queryFn: async () => {
      await completeRedirectSignIn()
      return fetchSession()
    },
  })
  const refresh = () => {
    // Whoever was signed in a moment ago is not who is now: nothing may go on in their name.
    resetAccountSync()
    resetPushSession()
    return queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY })
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6">
      <header className="flex items-center justify-between py-5">
        <Link
          to="/"
          className="focus-visible:ring-ring rounded-sm text-lg font-semibold tracking-tight outline-none focus-visible:ring-2"
        >
          {m.app_name()}
        </Link>
        <LocaleSwitcher />
      </header>
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col gap-6 pt-10 pb-16">
        <h1 className="text-3xl font-semibold tracking-tight">
          {m.account_title()}
        </h1>
        {session.isPending ? (
          <p className="text-muted-foreground text-sm">{m.account_loading()}</p>
        ) : session.data ? (
          <div className="flex flex-col gap-4">
            <p className="text-pretty">
              {m.account_signed_in_as({ email: session.data.email })}
            </p>
            <p className="text-muted-foreground text-sm text-pretty">
              {m.account_signed_in_note()}
            </p>
            <div className="flex gap-2">
              <Button asChild>
                <Link to="/projects">{m.account_to_projects()}</Link>
              </Button>
              <Button
                variant="secondary"
                onClick={async () => {
                  await signOut()
                  await refresh()
                }}
              >
                {m.account_sign_out()}
              </Button>
            </div>
            <AccountManage user={session.data} />
          </div>
        ) : (
          <SignInForm onDone={refresh} />
        )}
      </main>
    </div>
  )
}

function SignInForm(props: { onDone: () => Promise<unknown> }) {
  // Sent back from Google without being signed in: say why, once.
  const [redirectFailure] = useState(takeRedirectFailure)
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [failure, setFailure] = useState<AuthFailure | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  /** The address a code was sent to, while the form waits for that code. */
  const [confirming, setConfirming] = useState<string | null>(null)
  /** The address a password-reset code was sent to, while a new password is being set. */
  const [resetting, setResetting] = useState<string | null>(null)
  const [wasReset, setWasReset] = useState(false)
  const turnstileRef = useRef<TurnstileHandle>(null)
  const nameId = useId()
  const emailId = useId()
  const passwordId = useId()
  const errorId = useId()
  const isSignUp = mode === 'sign-up'

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (isBusy) return
    setIsBusy(true)
    setFailure(null)
    const address = email.trim()
    const proof = turnstileRef.current?.token() ?? null
    const result = isSignUp
      ? await signUp(
          name.trim() || address.split('@')[0],
          address,
          password,
          proof,
        )
      : await signIn(address, password, proof)
    // Each proof is good for one request.
    turnstileRef.current?.reset()
    setIsBusy(false)
    // A new account, or one whose address was never confirmed: the server has sent a code.
    if ((isSignUp && result === null) || result === 'email-not-verified')
      return setConfirming(address)
    if (result) setFailure(result)
    else await props.onDone()
  }

  if (resetting !== null)
    return (
      <ResetPassword
        email={resetting}
        onBack={() => setResetting(null)}
        onDone={() => {
          setResetting(null)
          setPassword('')
          setWasReset(true)
        }}
      />
    )
  if (confirming !== null)
    return (
      <ConfirmEmail
        email={confirming}
        onBack={() => setConfirming(null)}
        onDone={props.onDone}
      />
    )

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate={false}>
      <p className="text-muted-foreground text-sm text-pretty">
        {m.account_intro()}
      </p>
      <div
        role="group"
        aria-label={m.account_mode_label()}
        className="bg-muted grid grid-cols-2 gap-0.5 rounded-md p-0.5"
      >
        {(
          [
            ['sign-in', m.account_sign_in()],
            ['sign-up', m.account_sign_up()],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            className="aria-pressed:bg-card focus-visible:ring-ring text-muted-foreground aria-pressed:text-foreground rounded-sm px-2 py-1.5 text-sm outline-none focus-visible:ring-2 aria-pressed:shadow-xs"
            onClick={() => {
              setMode(value)
              setFailure(null)
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {isSignUp && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={nameId}>{m.account_field_name()}</Label>
          <Input
            id={nameId}
            autoComplete="name"
            value={name}
            maxLength={80}
            onChange={(event) => setName(event.currentTarget.value)}
          />
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={emailId}>{m.account_field_email()}</Label>
        <Input
          id={emailId}
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.currentTarget.value)}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={passwordId}>{m.account_field_password()}</Label>
        <Input
          id={passwordId}
          type="password"
          required
          minLength={isSignUp ? MIN_PASSWORD_LENGTH : undefined}
          autoComplete={isSignUp ? 'new-password' : 'current-password'}
          aria-describedby={failure ? errorId : undefined}
          value={password}
          onChange={(event) => setPassword(event.currentTarget.value)}
        />
        {isSignUp && (
          <p className="text-muted-foreground text-xs">
            {m.account_password_hint({ count: MIN_PASSWORD_LENGTH })}
          </p>
        )}
      </div>
      {failure && (
        <p id={errorId} role="alert" className="text-destructive text-sm">
          {FAILURE_TEXT[failure]()}
        </p>
      )}
      {redirectFailure && !failure && (
        <p role="alert" className="text-sm text-pretty text-[#8a5200]">
          {redirectFailure === 'not-linked'
            ? m.account_google_not_linked()
            : m.account_google_failed()}
        </p>
      )}
      {wasReset && !failure && (
        <p role="status" className="text-sm">
          {m.account_reset_done()}
        </p>
      )}
      <Turnstile ref={turnstileRef} />
      <Button type="submit" disabled={isBusy}>
        {isSignUp ? m.account_sign_up_submit() : m.account_sign_in()}
      </Button>
      {!isSignUp && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="self-start"
          disabled={isBusy}
          onClick={async () => {
            const address = email.trim()
            // The address the code goes to is the one in the form.
            if (address === '') return setFailure('invalid-email')
            setIsBusy(true)
            const result = await requestPasswordReset(
              address,
              turnstileRef.current?.token() ?? null,
            )
            turnstileRef.current?.reset()
            setIsBusy(false)
            if (result) setFailure(result)
            else setResetting(address)
          }}
        >
          {m.account_forgot()}
        </Button>
      )}
      <div className="text-muted-foreground flex items-center gap-3 text-xs">
        <span className="bg-border h-px flex-1" aria-hidden="true" />
        {m.account_or()}
        <span className="bg-border h-px flex-1" aria-hidden="true" />
      </div>
      <Button
        type="button"
        variant="outline"
        disabled={isBusy}
        onClick={async () => {
          setIsBusy(true)
          setFailure(null)
          setFailure(await signInWithGoogle('/account'))
          setIsBusy(false)
        }}
      >
        {m.account_google()}
      </Button>
    </form>
  )
}

/** The step after creating an account: the code sent to the address confirms it and signs the user in. */
function ConfirmEmail(props: {
  email: string
  onBack: () => void
  onDone: () => Promise<unknown>
}) {
  const [code, setCode] = useState('')
  const [failure, setFailure] = useState<AuthFailure | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const [wasResent, setWasResent] = useState(false)
  const turnstileRef = useRef<TurnstileHandle>(null)
  const codeId = useId()
  const errorId = useId()

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (isBusy) return
    setIsBusy(true)
    setFailure(null)
    const result = await verifyEmail(props.email, code)
    setIsBusy(false)
    if (result) setFailure(result)
    else await props.onDone()
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit}>
      <p className="text-pretty">
        {m.account_confirm_intro({ email: props.email })}
      </p>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={codeId}>{m.account_field_code()}</Label>
        <Input
          id={codeId}
          // The field appears because the user asked for the code.
          autoFocus
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={8}
          className="tracking-widest tabular-nums"
          aria-describedby={failure ? errorId : undefined}
          value={code}
          onChange={(event) => setCode(event.currentTarget.value)}
        />
      </div>
      {failure && (
        <p id={errorId} role="alert" className="text-destructive text-sm">
          {FAILURE_TEXT[failure]()}
        </p>
      )}
      {wasResent && !failure && (
        <p role="status" className="text-muted-foreground text-sm">
          {m.account_code_resent()}
        </p>
      )}
      <Button type="submit" disabled={isBusy}>
        {m.account_confirm_submit()}
      </Button>
      {/* For "Send the code again": sending e-mail needs the proof too. */}
      <Turnstile ref={turnstileRef} />
      <div className="flex justify-between">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isBusy}
          onClick={async () => {
            setFailure(null)
            const result = await sendVerificationCode(
              props.email,
              turnstileRef.current?.token() ?? null,
            )
            turnstileRef.current?.reset()
            if (result) setFailure(result)
            else setWasResent(true)
          }}
        >
          {m.account_resend_code()}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={props.onBack}>
          {m.account_other_email()}
        </Button>
      </div>
    </form>
  )
}

/** Setting a new password with the code sent to the address. */
function ResetPassword(props: {
  email: string
  onBack: () => void
  onDone: () => void
}) {
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [failure, setFailure] = useState<AuthFailure | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const codeId = useId()
  const passwordId = useId()
  const errorId = useId()

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (isBusy) return
    setIsBusy(true)
    setFailure(null)
    const result = await resetPassword(props.email, code, password)
    setIsBusy(false)
    if (result) setFailure(result)
    else props.onDone()
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit}>
      <p className="text-pretty">
        {m.account_reset_intro({ email: props.email })}
      </p>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={codeId}>{m.account_field_code()}</Label>
        <Input
          id={codeId}
          autoFocus
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={8}
          className="tracking-widest tabular-nums"
          value={code}
          onChange={(event) => setCode(event.currentTarget.value)}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={passwordId}>{m.account_field_new_password()}</Label>
        <Input
          id={passwordId}
          type="password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          autoComplete="new-password"
          aria-describedby={failure ? errorId : undefined}
          value={password}
          onChange={(event) => setPassword(event.currentTarget.value)}
        />
        <p className="text-muted-foreground text-xs">
          {m.account_password_hint({ count: MIN_PASSWORD_LENGTH })}
        </p>
      </div>
      {failure && (
        <p id={errorId} role="alert" className="text-destructive text-sm">
          {FAILURE_TEXT[failure]()}
        </p>
      )}
      <Button type="submit" disabled={isBusy}>
        {m.account_reset_submit()}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="self-start"
        onClick={props.onBack}
      >
        {m.account_back_to_sign_in()}
      </Button>
    </form>
  )
}
