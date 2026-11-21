import { useId } from 'react'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { m } from '#/paraglide/messages'
import { useConfirmEmail } from '../useConfirmEmail'
import { FormError } from './FormError'
import { Turnstile } from './Turnstile'

/** The step after creating an account: the code sent to the address confirms it and signs the user in. */
export function ConfirmEmail(props: {
  email: string
  onBack: () => void
  onDone: () => Promise<unknown>
}) {
  const step = useConfirmEmail(props.email, props.onDone)
  const codeId = useId()
  const errorId = useId()
  const { failure, isBusy } = step

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        void step.submit()
      }}
    >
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
          value={step.code}
          onChange={(event) => step.setCode(event.currentTarget.value)}
        />
      </div>
      <FormError id={errorId} failure={failure} />
      {step.wasResent && !failure && (
        <p role="status" className="text-muted-foreground text-sm">
          {m.account_code_resent()}
        </p>
      )}
      <Button type="submit" disabled={isBusy}>
        {m.account_confirm_submit()}
      </Button>
      {/* For "Send the code again": sending e-mail needs the proof too. */}
      <Turnstile ref={step.turnstileRef} />
      <div className="flex justify-between">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isBusy}
          onClick={() => void step.resend()}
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
