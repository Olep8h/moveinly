import { Check } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'

/**
 * "Mark done" for one message. Once done it stays the same button, only unavailable, so the
 * keyboard focus is not lost when it is pressed; `aria-describedby` names the message it is for.
 */
export function MarkDoneButton(props: {
  isDone: boolean
  describedBy: string
  onMark: () => void
}) {
  return (
    <Button
      type="button"
      variant={props.isDone ? 'ghost' : 'secondary'}
      size="sm"
      aria-describedby={props.describedBy}
      aria-disabled={props.isDone || undefined}
      className="aria-disabled:text-muted-foreground aria-disabled:cursor-default aria-disabled:hover:bg-transparent"
      onClick={props.isDone ? undefined : props.onMark}
    >
      {props.isDone && <Check aria-hidden="true" />}
      {props.isDone ? m.admin_done() : m.admin_mark_done()}
    </Button>
  )
}
