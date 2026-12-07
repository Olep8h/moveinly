import { m } from '#/paraglide/messages'
import { attemptResultUrl } from '../aiAttemptsRemote'
import { NoValue } from './NoValue'

/** The model's answer as JSON in a new tab while it is kept (30 days), else a dash. */
export function AttemptResultLink(props: {
  id: string
  kept: boolean
  /** The attempt's time, which tells this link from the others. */
  describedBy: string
}) {
  if (!props.kept) return <NoValue label={m.admin_attempts_not_kept()} />
  return (
    <a
      href={attemptResultUrl(props.id)}
      target="_blank"
      rel="noopener noreferrer"
      aria-describedby={props.describedBy}
      className="text-primary focus-visible:ring-ring rounded-sm text-sm underline-offset-2 outline-none hover:underline focus-visible:ring-2"
    >
      {m.admin_attempts_result()}
      <span className="sr-only"> {m.admin_attempts_new_tab()}</span>
    </a>
  )
}
