import { useId } from 'react'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { m } from '#/paraglide/messages'
import { MIN_PASSWORD_LENGTH } from '../failureText'
import { useSignInForm } from '../useSignInForm'
import { ConfirmEmail } from './ConfirmEmail'
import { FormError } from './FormError'
import { ModeSwitch } from './ModeSwitch'
import { ResetPassword } from './ResetPassword'
import { SignUpTerms } from './SignUpTerms'
import { Turnstile } from './Turnstile'
import type { SignInMode } from '../useSignInForm'

/** Signing in or creating an account, with the steps that may follow: a code from an e-mail, a new password. */
export function SignInForm(props: {
  onDone: () => Promise<unknown>
  /** Where to go once signed in: Google brings the browser back to it too. */
  next: string | null
  /** The claim of a kept quiz result (`keep=taste`): kept through the trip to Google as well. */
  keepTaste: boolean
  /** The form it opens on. */
  mode: SignInMode
  /** Sent to change the country for prices (`focus=country`): kept through the trip to Google. */
  isForCountry: boolean
}) {
  const form = useSignInForm(
    props.onDone,
    props.next,
    props.keepTaste,
    props.mode,
    props.isForCountry,
  )
  const nameId = useId()
  const emailId = useId()
  const passwordId = useId()
  const errorId = useId()
  const { step, isSignUp, failure, isBusy } = form

  if (step.kind === 'resetting')
    return (
      <ResetPassword
        email={step.email}
        onBack={form.backToForm}
        onDone={form.finishReset}
      />
    )
  if (step.kind === 'confirming')
    return (
      <ConfirmEmail
        email={step.email}
        onBack={form.backToForm}
        onDone={props.onDone}
      />
    )

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        void form.submit()
      }}
    >
      <p className="text-muted-foreground text-sm text-pretty">
        {m.account_intro()}
      </p>
      <ModeSwitch mode={form.mode} onChange={form.setMode} />
      {isSignUp && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={nameId}>{m.account_field_name()}</Label>
          <Input
            id={nameId}
            autoComplete="name"
            value={form.name}
            maxLength={80}
            onChange={(event) => form.setName(event.currentTarget.value)}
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
          value={form.email}
          onChange={(event) => form.setEmail(event.currentTarget.value)}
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
          value={form.password}
          onChange={(event) => form.setPassword(event.currentTarget.value)}
        />
        {isSignUp && (
          <p className="text-muted-foreground text-xs">
            {m.account_password_hint({ count: MIN_PASSWORD_LENGTH })}
          </p>
        )}
      </div>
      <FormError id={errorId} failure={failure} />
      {form.redirectFailure && !failure && (
        <p role="alert" className="text-sm text-pretty text-[#8a5200]">
          {form.redirectFailure === 'not-linked'
            ? m.account_google_not_linked()
            : m.account_google_failed()}
        </p>
      )}
      {form.wasReset && !failure && (
        <p role="status" className="text-sm">
          {m.account_reset_done()}
        </p>
      )}
      <Turnstile ref={form.turnstileRef} />
      {isSignUp && <SignUpTerms />}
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
          onClick={() => void form.forgotPassword()}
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
        onClick={() => void form.continueWithGoogle()}
      >
        {m.account_google()}
      </Button>
      {!isSignUp && <SignUpTerms />}
    </form>
  )
}
