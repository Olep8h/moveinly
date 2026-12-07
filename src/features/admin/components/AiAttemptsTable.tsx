import { m } from '#/paraglide/messages'
import { AiAttemptRow } from './AiAttemptRow'
import type { AdminAttempt } from '../aiAttemptsRemote'

const HEAD = 'px-4 py-3 text-left text-xs font-medium border-b border-border'

/**
 * The attempts as a table; under 768 px each row is a card (the header row is then only read
 * aloud). The roles are set because a table shown as blocks loses them in some browsers.
 */
export function AiAttemptsTable(props: { rows: readonly AdminAttempt[] }) {
  const now = new Date()
  const heads = [
    m.admin_attempts_col_when(),
    m.admin_attempts_col_account(),
    m.admin_attempts_col_status(),
    m.admin_attempts_col_charged(),
    m.admin_attempts_col_cost(),
    m.admin_attempts_col_duration(),
    m.admin_attempts_col_rooms(),
    m.admin_attempts_col_openings(),
    m.admin_attempts_col_warnings(),
    m.admin_attempts_col_reason(),
    m.admin_attempts_col_result(),
  ]
  return (
    <table
      role="table"
      className="bg-card block w-full rounded-xl border text-left md:table md:border-collapse"
    >
      <caption className="sr-only">{m.admin_attempts_caption()}</caption>
      <thead role="rowgroup" className="text-muted-foreground max-md:sr-only">
        <tr role="row">
          {heads.map((head) => (
            <th key={head} role="columnheader" scope="col" className={HEAD}>
              {head}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block md:table-row-group">
        {props.rows.map((row) => (
          <AiAttemptRow key={row.id} row={row} now={now} />
        ))}
      </tbody>
    </table>
  )
}
