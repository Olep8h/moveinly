import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { DEFAULT_ATTEMPTS } from '#/server/aiAccess/limits'
import { actionsFor } from '../aiRequestsView'
import { AttemptsForm } from './AttemptsForm'
import type { AdminAiRequest, AiRowDecision } from '../aiRequestsRemote'

/** What the owner can do with one account in its state: approve or add with a number, reject, revoke. */
export function AiRequestActions(props: {
  row: AdminAiRequest
  /** The address's element: every action names whom it is for. */
  describedBy: string
  isBusy: boolean
  onDecide: (input: AiRowDecision) => void
}) {
  const { row } = props
  const can = actionsFor(row.state)
  const decide = (action: AiRowDecision['action'], count?: number) =>
    props.onDecide({ ownerId: row.ownerId, email: row.email, action, count })
  return (
    <div className="flex flex-wrap items-center gap-2 md:justify-end">
      {can.approve && (
        <AttemptsForm
          label={m.admin_ai_count_label({ email: row.email })}
          submit={m.admin_ai_approve()}
          initial={DEFAULT_ATTEMPTS}
          describedBy={props.describedBy}
          isBusy={props.isBusy}
          onSubmit={(count) => decide('approve', count)}
        />
      )}
      {can.add && (
        <AttemptsForm
          label={m.admin_ai_add_label({ email: row.email })}
          submit={m.admin_ai_add()}
          initial={DEFAULT_ATTEMPTS}
          describedBy={props.describedBy}
          isBusy={props.isBusy}
          onSubmit={(count) => decide('add', count)}
        />
      )}
      {can.reject && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-describedby={props.describedBy}
          disabled={props.isBusy}
          onClick={() => decide('reject')}
        >
          {m.admin_ai_reject()}
        </Button>
      )}
      {can.revoke && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="text-destructive"
          aria-describedby={props.describedBy}
          disabled={props.isBusy}
          onClick={() => decide('revoke')}
        >
          {m.admin_ai_revoke()}
        </Button>
      )}
    </div>
  )
}
