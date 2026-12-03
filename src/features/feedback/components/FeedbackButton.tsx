import { MessageSquareWarning } from 'lucide-react'
import { Button } from '#/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '#/components/ui/tooltip'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { openFeedback } from '../feedbackDialog'
import { useFeedbackTooltip } from '../useFeedbackTooltip'

/**
 * "Tell us what's missing" in a page's header: an icon that opens the feedback form in place
 * (`FeedbackDialog`). It reads no session, so a prerendered header may hold it.
 */
export function FeedbackButton(props: {
  /** `small` in the editor's slim bar. */
  size?: 'default' | 'small'
  className?: string
}) {
  const tooltip = useFeedbackTooltip()
  return (
    <TooltipProvider>
      <Tooltip open={tooltip.open} onOpenChange={tooltip.onOpenChange}>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="secondary"
            size={props.size === 'small' ? 'icon-sm' : 'icon'}
            aria-label={m.feedback_open()}
            aria-haspopup="dialog"
            data-feedback-button
            className={cn('text-primary', props.className)}
            onClick={(event) => openFeedback({ from: event.currentTarget })}
          >
            <MessageSquareWarning aria-hidden="true" />
          </Button>
        </TooltipTrigger>
        {/* Closed at once, without the fade: while it fades it is still a layer over the dialog
            just opened and would take its Escape. `!`: tw-animate-css's `animate-out` comes later in
            the CSS, and tailwind-merge does not know it. */}
        <TooltipContent className="data-[state=closed]:animate-none!">
          {m.feedback_open()}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
