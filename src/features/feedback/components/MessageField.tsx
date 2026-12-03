import { Textarea } from '#/components/ui/textarea'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { MAX_MESSAGE_LENGTH } from '#/server/feedback/schema'
import { topicView } from '../topics'
import { FieldNote } from './FieldNote'
import type { Topic } from '#/server/feedback/schema'
import type { FieldError } from '../draft'

/** The message: its label and example follow the topic; a count shows how much room is left. */
export function MessageField(props: {
  id: string
  topic: Topic | null
  value: string
  onChange: (text: string) => void
  error: FieldError | undefined
}) {
  const view = topicView(props.topic)
  const count = props.value.trim().length
  const isOver = count > MAX_MESSAGE_LENGTH
  const noteId = `${props.id}-note`
  const limitId = `${props.id}-limit`
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={props.id} className="text-sm leading-snug font-medium">
        {view.question()}
      </label>
      <Textarea
        id={props.id}
        rows={5}
        required
        value={props.value}
        placeholder={view.example()}
        onChange={(event) => props.onChange(event.currentTarget.value)}
        aria-invalid={props.error !== undefined || undefined}
        aria-describedby={`${props.error ? `${noteId} ` : ''}${limitId}`}
        className="bg-card min-h-32 resize-y"
      />
      <div className="flex items-start justify-between gap-3">
        <FieldNote
          id={noteId}
          error={
            props.error === undefined
              ? null
              : props.error === 'too-long'
                ? m.feedback_too_long({ max: MAX_MESSAGE_LENGTH, count })
                : m.feedback_message_missing()
          }
        />
        <span id={limitId} className="sr-only">
          {m.feedback_message_limit({ max: MAX_MESSAGE_LENGTH })}
        </span>
        <span
          aria-hidden="true"
          className={cn(
            'ml-auto shrink-0 text-xs tabular-nums',
            isOver ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          {m.feedback_message_count({ count, max: MAX_MESSAGE_LENGTH })}
        </span>
      </div>
    </div>
  )
}
