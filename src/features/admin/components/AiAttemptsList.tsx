import { History } from 'lucide-react'
import { EmptyState } from '#/components/states/EmptyState'
import { ErrorState } from '#/components/states/ErrorState'
import { m } from '#/paraglide/messages'
import { AiAttemptsSkeleton } from './AiAttemptsSkeleton'
import { AiAttemptsTable } from './AiAttemptsTable'
import type { AdminAttempt } from '../aiAttemptsRemote'

/** The attempts: loading, could not load, none (of this account), or the table. */
export function AiAttemptsList(props: {
  /** One account's attempts are shown. */
  filtered: boolean
  rows: readonly AdminAttempt[] | undefined
  limit: number | null
  error: Error | null
  onRetry: () => void
}) {
  const { rows } = props
  if (rows === undefined)
    return props.error ? (
      <ErrorState
        message={m.admin_attempts_error()}
        onRetry={props.onRetry}
        align="center"
        className="bg-card rounded-xl border px-6 py-8"
      />
    ) : (
      <AiAttemptsSkeleton />
    )
  if (rows.length === 0)
    return (
      <EmptyState
        icon={History}
        text={
          props.filtered
            ? m.admin_attempts_empty_account()
            : m.admin_attempts_empty()
        }
        className="bg-card rounded-xl border"
      />
    )
  return (
    <div className="flex flex-col gap-3">
      <AiAttemptsTable rows={rows} />
      {props.limit !== null && (
        <p className="text-muted-foreground text-xs">
          {m.admin_list_limit({ count: props.limit })}
        </p>
      )}
    </div>
  )
}
