import { useId } from 'react'
import { LoaderCircle } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { Label } from '#/components/ui/label'
import { Textarea } from '#/components/ui/textarea'
import { m } from '#/paraglide/messages'
import { MAX_NOTE_LENGTH } from '#/server/aiAccess/limits'

/** Asking for access: an optional note, then "Ask for access". The note stays when sending fails. */
export function AiAccessRequestForm(props: {
  note: string
  onNoteChange: (note: string) => void
  tooLong: boolean
  isSending: boolean
  failed: boolean
  onSend: () => void
}) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  return (
    <form
      className="flex flex-col items-start gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        props.onSend()
      }}
    >
      <div className="flex w-full flex-col gap-1.5">
        <Label htmlFor={id}>{m.ai_access_note_label()}</Label>
        <Textarea
          id={id}
          value={props.note}
          rows={3}
          aria-describedby={props.tooLong ? `${hintId} ${errorId}` : hintId}
          aria-invalid={props.tooLong || undefined}
          onChange={(event) => props.onNoteChange(event.currentTarget.value)}
        />
        <p id={hintId} className="text-muted-foreground text-xs text-pretty">
          {m.ai_access_note_hint({ count: MAX_NOTE_LENGTH })}
        </p>
        {props.tooLong && (
          <p id={errorId} className="text-destructive text-xs">
            {m.ai_access_note_too_long({ count: MAX_NOTE_LENGTH })}
          </p>
        )}
      </div>
      <Button
        type="submit"
        size="sm"
        disabled={props.isSending}
        aria-disabled={props.tooLong || undefined}
      >
        {props.isSending && (
          <LoaderCircle className="animate-spin motion-reduce:animate-none" />
        )}
        {props.isSending ? m.ai_access_sending() : m.ai_access_request()}
      </Button>
      {props.failed && !props.isSending && (
        <p role="alert" className="text-destructive text-sm text-pretty">
          {m.ai_access_send_failed()}
        </p>
      )}
    </form>
  )
}
