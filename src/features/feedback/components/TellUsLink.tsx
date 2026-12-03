import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { openFeedback } from '../feedbackDialog'
import type { Topic } from '#/server/feedback/schema'

/**
 * A text button that opens the feedback form: "Nothing found? Tell us" in the catalogue's empty
 * states (the topic already picked), or another `label` where the header has no room for the icon.
 */
export function TellUsLink(props: {
  topic?: Topic
  label?: string
  className?: string
}) {
  return (
    <Button
      type="button"
      variant="link"
      size="sm"
      aria-haspopup="dialog"
      className={props.className}
      onClick={(event) =>
        openFeedback({ topic: props.topic, from: event.currentTarget })
      }
    >
      {props.label ?? m.feedback_tell_us()}
    </Button>
  )
}
