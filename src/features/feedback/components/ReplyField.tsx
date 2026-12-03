import { Input } from '#/components/ui/input'
import { m } from '#/paraglide/messages'
import { FieldLabel } from './FieldLabel'
import { FieldNote } from './FieldNote'
import type { FieldError } from '../draft'

/** Where to answer: the account's address to start with (optional), or a guest's own (required). */
export function ReplyField(props: {
  id: string
  value: string
  onChange: (text: string) => void
  isRequired: boolean
  error: FieldError | undefined
}) {
  const noteId = `${props.id}-note`
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <FieldLabel
        htmlFor={props.id}
        text={m.feedback_reply_label()}
        isRequired={props.isRequired}
      />
      <Input
        id={props.id}
        type="email"
        autoComplete="email"
        required={props.isRequired}
        value={props.value}
        onChange={(event) => props.onChange(event.currentTarget.value)}
        aria-invalid={props.error !== undefined || undefined}
        aria-describedby={noteId}
        className="bg-card h-10"
      />
      <FieldNote
        id={noteId}
        error={
          props.error === undefined
            ? null
            : props.error === 'not-an-address'
              ? m.feedback_reply_invalid()
              : m.feedback_reply_missing()
        }
        hint={
          props.isRequired
            ? m.feedback_reply_hint_guest()
            : m.feedback_reply_hint_account()
        }
      />
    </div>
  )
}
