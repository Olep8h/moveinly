import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import { whenOf } from '../feedbackView'
import { AI_STATUS_NAMES } from '../labels'
import { AiRequestActions } from './AiRequestActions'
import type { ReactNode } from 'react'
import type { AdminAiRequest, AiDecisionInput } from '../aiRequestsRemote'

const CELL =
  'block px-4 py-1.5 align-top md:table-cell md:py-3.5 md:border-b md:border-border'

/** The column's name over a cell on a narrow screen, where the header row is hidden (and read anyway). */
function CellLabel(props: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="text-muted-foreground block text-xs font-medium md:hidden"
    >
      {props.children}
    </span>
  )
}

/** One account of the owner's access list: a table row, a card on a narrow screen. */
export function AiRequestRow(props: {
  row: AdminAiRequest
  now: Date
  isBusy: boolean
  onDecide: (input: AiDecisionInput) => void
}) {
  const { row } = props
  const locale = getLocale()
  const when = whenOf(row.requestedAt, props.now, locale)
  const emailId = `ai-request-${row.ownerId}`
  return (
    <tr
      role="row"
      className="border-border block border-b py-2 last:border-b-0 md:table-row md:py-0"
    >
      <td role="cell" className={`${CELL} md:whitespace-nowrap`}>
        <time
          dateTime={row.requestedAt}
          title={new Date(row.requestedAt).toLocaleString(locale)}
          className="text-muted-foreground text-sm"
        >
          {when.day === 'today'
            ? m.admin_when_today({ time: when.text })
            : when.day === 'yesterday'
              ? m.admin_when_yesterday({ time: when.text })
              : when.text}
        </time>
      </td>
      <td role="cell" className={`${CELL} text-sm`}>
        <CellLabel>{m.admin_ai_col_who()}</CellLabel>
        <a
          id={emailId}
          href={`mailto:${row.email}`}
          className="text-primary focus-visible:ring-ring rounded-sm break-all underline-offset-2 outline-none hover:underline focus-visible:ring-2"
        >
          {row.email}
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
