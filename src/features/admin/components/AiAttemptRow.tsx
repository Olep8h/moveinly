import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import { usdOf } from '../aiRequestsView'
import {
  CHARGED,
  attemptAccountOf,
  durationSecondsOf,
  reasonOf,
} from '../aiAttemptsView'
import { ATTEMPT_STATUS_NAMES, CHARGED_NAMES } from '../labels'
import { AdminTime } from './AdminTime'
import { AttemptReason } from './AttemptReason'
import { AttemptResultLink } from './AttemptResultLink'
import { AttemptWarnings } from './AttemptWarnings'
import { CELL, CellLabel } from './CellLabel'
import { EmailText } from './EmailText'
import { NoValue } from './NoValue'
import type { AdminAttempt } from '../aiAttemptsRemote'

const NUMBER = `${CELL} text-sm tabular-nums max-md:inline-block md:whitespace-nowrap`

/** One attempt of the owner's log: a table row, a card on a narrow screen. */
export function AiAttemptRow(props: { row: AdminAttempt; now: Date }) {
  const { row } = props
  const account = attemptAccountOf(row)
  const seconds = durationSecondsOf(row)
  const timeId = `attempt-${row.id}`
  const unknown = <NoValue label={m.admin_attempts_no_value()} />
  return (
    <tr
      role="row"
      className="border-border block border-b py-2 last:border-b-0 md:table-row md:py-0"
    >
      <td role="cell" className={`${CELL} md:whitespace-nowrap`}>
        <AdminTime id={timeId} at={row.startedAt} now={props.now} />
      </td>
      <td role="cell" className={`${CELL} text-sm`}>
        <CellLabel>{m.admin_attempts_col_account()}</CellLabel>
        {account.kind === 'email' ? (
          <EmailText email={account.email} />
        ) : account.kind === 'id' ? (
          <span className="break-all">{account.ownerId}</span>
        ) : (
          m.admin_attempts_closed()
        )}
      </td>
      <td role="cell" className={`${CELL} max-md:inline-block`}>
        <span className="bg-secondary text-secondary-foreground inline-block rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
          {ATTEMPT_STATUS_NAMES[row.status]()}
        </span>
      </td>
      <td role="cell" className={NUMBER}>
        <CellLabel>{m.admin_attempts_col_charged()}</CellLabel>
        {CHARGED_NAMES[CHARGED[row.status]]()}
      </td>
      <td role="cell" className={NUMBER}>
        <CellLabel>{m.admin_attempts_col_cost()}</CellLabel>
        {row.costMicroUsd === null
          ? unknown
          : usdOf(row.costMicroUsd, getLocale())}
      </td>
      <td role="cell" className={NUMBER}>
        <CellLabel>{m.admin_attempts_col_duration()}</CellLabel>
        {seconds === null ? unknown : m.admin_attempts_seconds({ seconds })}
      </td>
      <td role="cell" className={NUMBER}>
        <CellLabel>{m.admin_attempts_col_rooms()}</CellLabel>
        {row.rooms ?? unknown}
      </td>
      <td role="cell" className={NUMBER}>
        <CellLabel>{m.admin_attempts_col_openings()}</CellLabel>
        {row.openings ?? unknown}
      </td>
      <td role="cell" className={`${CELL} md:min-w-40`}>
        <CellLabel>{m.admin_attempts_col_warnings()}</CellLabel>
        <AttemptWarnings codes={row.warnings} />
      </td>
      <td role="cell" className={`${CELL} md:min-w-32`}>
        <CellLabel>{m.admin_attempts_col_reason()}</CellLabel>
        <AttemptReason code={reasonOf(row)} />
      </td>
      <td role="cell" className={`${CELL} md:whitespace-nowrap`}>
        <CellLabel>{m.admin_attempts_col_result()}</CellLabel>
        <AttemptResultLink
          id={row.id}
          kept={row.resultKept}
          describedBy={timeId}
        />
      </td>
    </tr>
  )
}
