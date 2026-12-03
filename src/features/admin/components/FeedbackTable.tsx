import { m } from '#/paraglide/messages'
import { FeedbackRow } from './FeedbackRow'
import type { AdminFeedback } from '../remote'

const HEAD = 'px-4 py-3 text-left text-xs font-medium border-b border-border'

/**
 * The messages as a table; under 768 px each row is a card (the header row is then only read
 * aloud). The roles are set because a table shown as blocks loses them in some browsers.
 */
export function FeedbackTable(props: {
  rows: readonly AdminFeedback[]
  onMarkDone: (id: string) => void
}) {
  const now = new Date()
  return (
    <table
      role="table"
      className="bg-card block w-full rounded-xl border text-left md:table md:border-collapse"
    >
      <caption className="sr-only">{m.admin_list_caption()}</caption>
      <thead role="rowgroup" className="text-muted-foreground max-md:sr-only">
        <tr role="row">
          <th role="columnheader" scope="col" className={HEAD}>
            {m.admin_col_when()}
          </th>
          <th role="columnheader" scope="col" className={HEAD}>
            {m.admin_col_topic()}
          </th>
          <th role="columnheader" scope="col" className={HEAD}>
            {m.admin_col_country()}
          </th>
          <th role="columnheader" scope="col" className={HEAD}>
            {m.admin_col_message()}
          </th>
          <th role="columnheader" scope="col" className={HEAD}>
            {m.admin_col_from()}
          </th>
          <th role="columnheader" scope="col" className={HEAD}>
            <span className="sr-only">{m.admin_col_action()}</span>
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup" className="block md:table-row-group">
        {props.rows.map((row) => (
          <FeedbackRow
            key={row.id}
            row={row}
            now={now}
            onMarkDone={() => props.onMarkDone(row.id)}
          />
        ))}
      </tbody>
    </table>
  )
}
