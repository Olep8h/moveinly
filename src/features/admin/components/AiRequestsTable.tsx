import { m } from '#/paraglide/messages'
import { AiRequestRow } from './AiRequestRow'
import type { AdminAiRequest, AiDecisionInput } from '../aiRequestsRemote'

const HEAD = 'px-4 py-3 text-left text-xs font-medium border-b border-border'

/**
 * The requests as a table; under 768 px each row is a card (the header row is then only read
 * aloud). The roles are set because a table shown as blocks loses them in some browsers.
 */
export function AiRequestsTable(props: {
  rows: readonly AdminAiRequest[]
  onDecide: (input: AiDecisionInput) => void
  busyOwnerId: string | null
}) {
  const now = new Date()
  const heads = [
    m.admin_ai_col_when(),
    m.admin_ai_col_who(),
    m.admin_ai_col_note(),
    m.admin_ai_col_status(),
    m.admin_ai_col_attempts(),
  ]
  return (
    <table
      role="table"
      className="bg-card block w-full rounded-xl border text-left md:table md:border-collapse"
    >
      <caption className="sr-only">{m.admin_ai_caption()}</caption>
      <thead role="rowgroup" className="text-muted-foreground max-md:sr-only">
        <tr role="row">
          {heads.map((head) => (
            <th key={head} role="columnheader" scope="col" className={HEAD}>
              {head}
            </th>
          ))}
          <th role="columnheader" scope="col" className={HEAD}>
            <span className="sr-only">{m.admin_ai_col_actions()}</span>
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup" className="block md:table-row-group">
        {props.rows.map((row) => (
          <AiRequestRow
            key={row.ownerId}
            row={row}
            now={now}
            isBusy={props.busyOwnerId === row.ownerId}
            onDecide={props.onDecide}
          />
        ))}
      </tbody>
    </table>
  )
}
