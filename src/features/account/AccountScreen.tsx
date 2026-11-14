import { useId, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { m } from '#/paraglide/messages'
import {
  SESSION_QUERY_KEY,
  fetchSession,
  signIn,
  signOut,
  signUp,
} from './session'
import type { AuthFailure } from './session'
import type { FormEvent } from 'react'

const MIN_PASSWORD_LENGTH = 8

const FAILURE_TEXT: Record<AuthFailure, () => string> = {
  'wrong-credentials': m.account_error_wrong_credentials,
  'email-taken': m.account_error_email_taken,
  'weak-password': m.account_error_weak_password,
  'invalid-email': m.account_error_invalid_email,
  'slow-down': m.account_error_slow_down,
  unavailable: m.account_error_unavailable,
}

/** Signing in, creating an account and signing out. An account is optional: it keeps projects on every device. */
export function AccountScreen() {
  const queryClient = useQueryClient()
  const session = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: fetchSession,
  })
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY })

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
          </div>
        ) : (
          <SignInForm onDone={refresh} />
        )}
      </main>
    </div>
  )
}

function SignInForm(props: { onDone: () => Promise<unknown> }) {
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [failure, setFailure] = useState<AuthFailure | null>(null)
  const [isBusy, setIsBusy] = useState(false)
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
    const result = isSignUp
      ? await signUp(name.trim() || email.split('@')[0], email.trim(), password)
      : await signIn(email.trim(), password)
    setIsBusy(false)
    if (result) setFailure(result)
    else await props.onDone()
  }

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
      <Button type="submit" disabled={isBusy}>
        {isSignUp ? m.account_sign_up_submit() : m.account_sign_in()}
      </Button>
    </form>
  )
}
