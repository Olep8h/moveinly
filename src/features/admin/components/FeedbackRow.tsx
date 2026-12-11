import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import { countryName, whenOf } from '../feedbackView'
import { TOPIC_TAGS } from '../labels'
import { EmailText } from './EmailText'
import { FeedbackDetails } from './FeedbackDetails'
import { MarkDoneButton } from './MarkDoneButton'
import type { ReactNode } from 'react'
import type { AdminFeedback } from '../remote'

const CELL =
  'block px-4 py-1.5 align-top md:table-cell md:py-3.5 md:border-b md:border-border'

/** On a narrow screen when, topic and country share the card's first line, without their names. */
const INLINE = 'max-md:inline-block max-md:pr-0 max-md:align-middle'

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

/** One message of the owner's list: a table row, a card on a narrow screen. */
export function FeedbackRow(props: {
  row: AdminFeedback
  now: Date
  onMarkDone: () => void
}) {
  const { row } = props
  const locale = getLocale()
  const when = whenOf(row.createdAt, props.now, locale)
  const messageId = `feedback-message-${row.id}`
  return (
    <tr
      role="row"
      className="border-border block border-b py-2 last:border-b-0 md:table-row md:py-0"
    >
      <td role="cell" className={`${CELL} ${INLINE} md:whitespace-nowrap`}>
        <time
          dateTime={row.createdAt}
          title={new Date(row.createdAt).toLocaleString(locale)}
          className="text-muted-foreground text-sm"
        >
          {when.day === 'today'
            ? m.admin_when_today({ time: when.text })
            : when.day === 'yesterday'
              ? m.admin_when_yesterday({ time: when.text })
              : when.text}
        </time>
      </td>
      <td role="cell" className={`${CELL} ${INLINE}`}>
        <span className="bg-secondary text-secondary-foreground inline-block rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
          {TOPIC_TAGS[row.topic]()}
        </span>
      </td>
      <td
        role="cell"
        className={`${CELL} ${INLINE} text-sm md:whitespace-nowrap`}
      >
        {row.country === null ? (
          <>
            <span aria-hidden="true">—</span>
            <span className="sr-only">{m.admin_country_none()}</span>
          </>
        ) : (
          countryName(row.country, locale)
        )}
      </td>
      <td role="cell" className={`${CELL} md:min-w-64`}>
        <CellLabel>{m.admin_col_message()}</CellLabel>
        <p
          id={messageId}
          className="text-sm leading-relaxed break-words whitespace-pre-wrap"
        >
          {row.message}
        </p>
        <FeedbackDetails row={row} />
      </td>
      <td role="cell" className={`${CELL} text-sm md:whitespace-nowrap`}>
        <CellLabel>{m.admin_col_from()}</CellLabel>
        {row.replyEmail === null ? (
          <span className="text-muted-foreground">
            {m.admin_from_no_reply()}
          </span>
        ) : (
          <a
            href={`mailto:${row.replyEmail}`}
            className="text-primary focus-visible:ring-ring rounded-sm underline-offset-2 outline-none hover:underline focus-visible:ring-2"
          >
            <EmailText email={row.replyEmail} />
          </a>
        )}
        <span className="text-muted-foreground block text-xs">
          {row.fromAccount ? m.admin_from_account() : m.admin_from_guest()}
        </span>
      </td>
      <td role="cell" className={`${CELL} pt-2 pb-3 md:text-right`}>
        <MarkDoneButton
          isDone={row.doneAt !== null}
          describedBy={messageId}
          onMark={props.onMarkDone}
        />
      </td>
    </tr>
  )
}
