import { m } from '#/paraglide/messages'
import { warningGroupsOf } from '../aiAttemptsView'
import { NoValue } from './NoValue'

/** An attempt's warnings as their codes, each once with how many times it came. */
export function AttemptWarnings(props: { codes: readonly string[] | null }) {
  if (props.codes === null)
    return <NoValue label={m.admin_attempts_no_value()} />
  const groups = warningGroupsOf(props.codes)
  if (groups.length === 0)
    return (
      <span className="text-muted-foreground text-sm">
        {m.admin_attempts_no_warnings()}
      </span>
    )
  return (
    <ul className="flex flex-wrap gap-1">
      {groups.map((group) => (
        <li
          key={group.code}
          className="bg-secondary text-secondary-foreground rounded px-1.5 py-0.5 font-mono text-xs whitespace-nowrap"
        >
          {group.count > 1 ? `${group.code} ×${group.count}` : group.code}
        </li>
      ))}
    </ul>
  )
}
