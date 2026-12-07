import { useId } from 'react'
import { m } from '#/paraglide/messages'
import { AiAttemptsFilter } from './AiAttemptsFilter'
import { AiAttemptsList } from './AiAttemptsList'
import type { AdminAttempt } from '../aiAttemptsRemote'
import type { AccountOption } from '../aiAttemptsView'

/** "Attempts": every reading of a plan, of one account or of all, under the access requests. */
export function AiAttemptsSection(props: {
  owner: string | null
  options: readonly AccountOption[]
  onOwnerChange: (owner: string | null) => void
  rows: readonly AdminAttempt[] | undefined
  limit: number | null
  error: Error | null
  onRetry: () => void
}) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <h2 id={headingId} className="text-lg font-semibold tracking-tight">
        {m.admin_attempts_title()}
      </h2>
      <AiAttemptsFilter
        owner={props.owner}
        options={props.options}
        onChange={props.onOwnerChange}
      />
      <AiAttemptsList
        filtered={props.owner !== null}
        rows={props.rows}
        limit={props.limit}
        error={props.error}
        onRetry={props.onRetry}
      />
    </section>
  )
}
