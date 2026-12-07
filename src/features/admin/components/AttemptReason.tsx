import { m } from '#/paraglide/messages'
import { NoValue } from './NoValue'

/** Why an attempt did not end in a draft, as the server's code; a dash when there is none. */
export function AttemptReason(props: { code: string | null }) {
  if (props.code === null)
    return <NoValue label={m.admin_attempts_no_reason()} />
  return (
    <span className="bg-secondary text-secondary-foreground inline-block rounded px-1.5 py-0.5 font-mono text-xs break-all">
      {props.code}
    </span>
  )
}
