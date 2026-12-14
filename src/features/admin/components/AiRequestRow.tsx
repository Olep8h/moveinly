import { m } from '#/paraglide/messages'
import { AI_STATUS_NAMES } from '../labels'
import { AdminTime } from './AdminTime'
import { AiRequestActions } from './AiRequestActions'
import { CELL, CellLabel } from './CellLabel'
import { EmailText } from './EmailText'
import type { AdminAiRequest, AiRowDecision } from '../aiRequestsRemote'

/** One account of the owner's access list: a table row, a card on a narrow screen. */
export function AiRequestRow(props: {
  row: AdminAiRequest
  now: Date
  isBusy: boolean
  onDecide: (input: AiRowDecision) => void
}) {
  const { row } = props
  const emailId = `ai-request-${row.ownerId}`
  return (
    <tr
      role="row"
      className="border-border block border-b py-2 last:border-b-0 md:table-row md:py-0"
    >
      <td role="cell" className={`${CELL} md:whitespace-nowrap`}>
        <AdminTime at={row.requestedAt} now={props.now} />
      </td>
      <td role="cell" className={`${CELL} text-sm`}>
        <CellLabel>{m.admin_ai_col_who()}</CellLabel>
        <a
          id={emailId}
          href={`mailto:${row.email}`}
          className="text-primary focus-visible:ring-ring rounded-sm underline-offset-2 outline-none hover:underline focus-visible:ring-2"
        >
          <EmailText email={row.email} />
        </a>
      </td>
      <td role="cell" className={`${CELL} md:min-w-56`}>
        <CellLabel>{m.admin_ai_col_note()}</CellLabel>
        {row.note === null ? (
          <span className="text-muted-foreground text-sm">
            {m.admin_ai_no_note()}
          </span>
        ) : (
          <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">
            {row.note}
          </p>
        )}
      </td>
      <td role="cell" className={`${CELL} max-md:inline-block`}>
        <span className="bg-secondary text-secondary-foreground inline-block rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
          {AI_STATUS_NAMES[row.state]()}
        </span>
      </td>
      <td
        role="cell"
        className={`${CELL} text-sm tabular-nums max-md:inline-block md:whitespace-nowrap`}
      >
        <CellLabel>{m.admin_ai_col_attempts()}</CellLabel>
        {m.admin_ai_attempts({ used: row.used, granted: row.granted })}
      </td>
      <td role="cell" className={`${CELL} pt-2 pb-3`}>
        <AiRequestActions
          row={row}
          describedBy={emailId}
          isBusy={props.isBusy}
          onDecide={props.onDecide}
        />
      </td>
    </tr>
  )
}
