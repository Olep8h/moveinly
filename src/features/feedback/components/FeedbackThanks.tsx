import { useEffect, useRef } from 'react'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'

/**
 * After "Send": the form gives way to a thank-you, announced and given the focus. The tick is
 * drawn once (each stroke grows from its start: only `transform`); under reduced motion it is
 * simply there.
 */
export function FeedbackThanks(props: {
  replyTo: string | null
  /** "Back to where you were"; absent where there is nowhere to go back to. */
  onBack: (() => void) | null
  onAnother: () => void
  /** On a page it is a card of its own; in the dialog it sits on the dialog's white. */
  place: 'dialog' | 'page'
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.focus()
  }, [])
  return (
    <div
      ref={ref}
      role="status"
      tabIndex={-1}
      className={cn(
        'motion-safe:animate-feedback-thanks flex flex-col items-start gap-3 outline-none',
        props.place === 'page' ? 'bg-card rounded-xl border p-8' : 'py-2',
      )}
    >
      <span className="bg-secondary flex size-12 items-center justify-center rounded-full">
        <svg
          aria-hidden="true"
          width="26"
          height="26"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          className="text-primary"
        >
          {/* The tick's two strokes, each drawn from its start: 5,12.5 to 9.5,17, then up to 19,7.5. */}
          <g transform="translate(5 12.5) rotate(45)">
            <line
              x1="0"
              y1="0"
              x2="6.36"
              y2="0"
              className="motion-safe:animate-feedback-tick-short origin-[0_0]"
            />
          </g>
          <g transform="translate(9.5 17) rotate(-45)">
            <line
              x1="0"
              y1="0"
              x2="13.44"
              y2="0"
              className="motion-safe:animate-feedback-tick-long origin-[0_0]"
            />
          </g>
        </svg>
      </span>
      <h3 className="text-xl font-semibold tracking-tight">
        {m.feedback_thanks_title()}
      </h3>
      <p className="text-muted-foreground max-w-xl text-sm text-pretty">
        {props.replyTo === null
          ? m.feedback_thanks_no_reply()
          : m.feedback_thanks_reply({ email: props.replyTo })}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {props.onBack && (
          <Button
            type="button"
            variant="secondary"
            size="lg"
            className="px-4"
            onClick={props.onBack}
          >
            {m.feedback_back()}
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="lg"
          className="text-primary px-3"
          onClick={props.onAnother}
        >
          {m.feedback_send_another()}
        </Button>
      </div>
    </div>
  )
}
