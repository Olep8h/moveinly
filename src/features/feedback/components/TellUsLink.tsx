import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { openFeedback } from '../feedbackDialog'
import type { Topic } from '#/server/feedback/schema'

/** "Nothing found? Tell us" in the catalogue's empty states: the form with the topic already picked. */
export function TellUsLink(props: { topic: Topic }) {
  return (
    <Button
      type="button"
      variant="link"
      size="sm"
      aria-haspopup="dialog"
      onClick={(event) =>
        openFeedback({ topic: props.topic, from: event.currentTarget })
      }
    >
      {m.feedback_tell_us()}
    </Button>
  )
}
