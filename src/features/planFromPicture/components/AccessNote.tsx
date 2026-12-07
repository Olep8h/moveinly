import { CircleSlash, Hourglass, MailWarning } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import { openFeedback } from '#/features/feedback/feedbackDialog'
import { m } from '#/paraglide/messages'
import type { PlanCardView } from '../entryView'

/** Where the access stands when the plan cannot be read now; "Draw it yourself" is beside it. */
export function AccessNote(props: {
  view: Extract<
    PlanCardView,
    { kind: 'waiting' | 'rejected' | 'revoked' | 'no-attempts' | 'unconfirmed' }
  >
}) {
  const { view } = props
  const Icon =
    view.kind === 'waiting'
      ? Hourglass
      : view.kind === 'unconfirmed'
        ? MailWarning
        : CircleSlash
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p role="status" className="flex items-start gap-2 text-pretty">
        <Icon
          aria-hidden="true"
          className="text-muted-foreground mt-0.5 size-4 shrink-0"
        />
        <span>
          {view.kind === 'waiting'
            ? m.ai_access_waiting()
            : view.kind === 'rejected'
              ? m.ai_access_rejected()
              : view.kind === 'revoked'
                ? m.ai_access_revoked()
                : view.kind === 'unconfirmed'
                  ? m.picture_access_unconfirmed()
                  : m.picture_access_none_left({ granted: view.granted })}
        </span>
      </p>
      {view.kind === 'waiting' && (
        <>
          <p className="text-muted-foreground text-pretty">
            {m.picture_access_on_account()}{' '}
            <Link
              to="/account"
              className="text-primary underline-offset-2 hover:underline"
            >
              {m.picture_account_link()}
            </Link>
          </p>
          <p className="text-muted-foreground text-pretty">
            {m.picture_access_meanwhile()}
          </p>
        </>
      )}
      {view.kind === 'no-attempts' && (
        <div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => openFeedback({ topic: 'other' })}
          >
            {m.picture_access_more()}
          </Button>
        </div>
      )}
    </div>
  )
}
