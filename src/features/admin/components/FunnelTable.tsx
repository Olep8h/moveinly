import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import { EVENT_NAMES } from '#/server/events/names'
import { GUEST_STEP_NAMES } from '#/server/events/guestSteps'
import { weekStartOf } from '../funnelView'
import { GUEST_STEP_LABELS, STEP_NAMES } from '../labels'
import { CountCell, FUNNEL_CELL } from './CountCell'
import type { FunnelWeek } from '../remote'

/** The rounds of the quiz are read one by one, in the table of details. */
const VISIT_STEPS = GUEST_STEP_NAMES.filter(
  (name) => name !== 'quiz_round_done',
)
const STEP_HEAD = `${FUNNEL_CELL} text-right align-bottom font-medium`
/** Where the accounts' half begins. */
const ACCOUNTS_EDGE = 'border-l border-l-border'

/**
 * The weekly funnel: a week per row (newest first), a step per column in the order of the way:
 * visits without an account, then distinct accounts. On a narrow screen the table scrolls sideways
 * in its own box, which the keyboard can reach, with the week column kept in view.
 */
export function FunnelTable(props: {
  weeks: readonly FunnelWeek[]
  /** Visits by week and step (`visitsBy`). */
  visits: ReadonlyMap<string, ReadonlyMap<string, number>>
  labelledBy: string
}) {
  const dateOf = new Intl.DateTimeFormat(getLocale(), {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
  return (
    <div
      role="region"
      aria-labelledby={props.labelledBy}
      tabIndex={0}
      className="bg-card focus-visible:ring-ring overflow-x-auto rounded-xl border outline-none focus-visible:ring-2"
    >
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{m.admin_funnel_caption()}</caption>
        <thead className="text-muted-foreground text-xs">
          <tr>
            <th
              scope="col"
              rowSpan={2}
              className={`${FUNNEL_CELL} bg-card sticky left-0 text-left align-bottom font-medium`}
            >
              {m.admin_funnel_week()}
            </th>
            <th
              scope="colgroup"
              colSpan={VISIT_STEPS.length}
              className="text-foreground px-2 pt-2 text-left font-medium"
            >
              {m.admin_funnel_visits()}
            </th>
            <th
              scope="colgroup"
              colSpan={EVENT_NAMES.length}
              className={`${ACCOUNTS_EDGE} text-foreground px-2 pt-2 text-left font-medium`}
            >
              {m.admin_funnel_accounts()}
            </th>
          </tr>
          <tr>
            {VISIT_STEPS.map((name) => (
              <th key={name} scope="col" className={STEP_HEAD}>
                {GUEST_STEP_LABELS[name]()}
              </th>
            ))}
            {EVENT_NAMES.map((name, index) => (
              <th
                key={name}
                scope="col"
                className={`${STEP_HEAD} ${index === 0 ? ACCOUNTS_EDGE : ''}`}
              >
                {STEP_NAMES[name]()}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {props.weeks.map(({ week, counts }) => {
            const start = weekStartOf(week)
            return (
              <tr key={week}>
                <th
                  scope="row"
                  className={`${FUNNEL_CELL} bg-card sticky left-0 text-left font-medium whitespace-nowrap`}
                >
                  {week}{' '}
                  {start && (
                    <span className="text-muted-foreground block text-xs font-normal">
                      {m.admin_funnel_week_from({ date: dateOf.format(start) })}
                    </span>
                  )}
                </th>
                {VISIT_STEPS.map((name) => (
                  <CountCell
                    key={name}
                    count={props.visits.get(week)?.get(name) ?? 0}
                  />
                ))}
                {EVENT_NAMES.map((name, index) => (
                  <CountCell
                    key={name}
                    count={counts[name]}
                    className={index === 0 ? ACCOUNTS_EDGE : undefined}
                  />
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
