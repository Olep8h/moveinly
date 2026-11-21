import { useId } from 'react'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { m } from '#/paraglide/messages'
import { MIN_PASSWORD_LENGTH } from '../failureText'
import { useResetPassword } from '../useResetPassword'
import { FormError } from './FormError'

/** Setting a new password with the code sent to the address. */
export function ResetPassword(props: {
  email: string
  onBack: () => void
  onDone: () => void
}) {
  const step = useResetPassword(props.email, props.onDone)
  const codeId = useId()
  const passwordId = useId()
  const errorId = useId()
  const { failure } = step

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        void step.submit()
      }}
    >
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
          value={step.code}
          onChange={(event) => step.setCode(event.currentTarget.value)}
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
          value={step.password}
          onChange={(event) => step.setPassword(event.currentTarget.value)}
        />
        <p className="text-muted-foreground text-xs">
          {m.account_password_hint({ count: MIN_PASSWORD_LENGTH })}
        </p>
      </div>
      <FormError id={errorId} failure={failure} />
      <Button type="submit" disabled={step.isBusy}>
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
