import { Inbox } from 'lucide-react'
import { EmptyState } from '#/components/states/EmptyState'
import { ErrorState } from '#/components/states/ErrorState'
import { m } from '#/paraglide/messages'
import { AiRequestsSkeleton } from './AiRequestsSkeleton'
import { AiRequestsTable } from './AiRequestsTable'
import type { AiRequestFilter } from '#/server/aiAccess/limits'
import type { AdminAiRequest, AiDecisionInput } from '../aiRequestsRemote'

/** The access requests for the filter: loading, could not load, none, or the table. */
export function AiRequestsList(props: {
  filter: AiRequestFilter
  rows: readonly AdminAiRequest[] | undefined
  /** Where the server's list stopped, when it did. */
  limit: number | null
  error: Error | null
  onRetry: () => void
  onDecide: (input: AiDecisionInput) => void
  busyOwnerId: string | null
  /** The address of the account just decided on. */
  savedEmail: string | null
  failed: boolean
}) {
  const { rows } = props
  return (
    <div className="flex flex-col gap-3">
      <p role="status" className="sr-only">
        {props.savedEmail === null
          ? ''
          : m.admin_ai_saved({ email: props.savedEmail })}
      </p>
      {props.failed && <ErrorState message={m.admin_ai_action_failed()} />}
      {rows === undefined ? (
        props.error ? (
          <ErrorState
            message={m.admin_ai_list_error()}
            onRetry={props.onRetry}
            align="center"
            className="bg-card rounded-xl border px-6 py-8"
          />
        ) : (
          <AiRequestsSkeleton />
        )
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Inbox}
          text={
            props.filter === 'waiting'
              ? m.admin_ai_list_empty_waiting()
              : m.admin_ai_list_empty()
          }
          className="bg-card rounded-xl border"
        />
      ) : (
        <>
          <AiRequestsTable
            rows={rows}
            onDecide={props.onDecide}
            busyOwnerId={props.busyOwnerId}
          />
          {props.limit !== null && (
            <p className="text-muted-foreground text-xs">
              {m.admin_list_limit({ count: props.limit })}
            </p>
          )}
        </>
      )}
    </div>
  )
}
