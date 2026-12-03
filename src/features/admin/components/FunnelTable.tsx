import { ChartColumn } from 'lucide-react'
import { useId } from 'react'
import { EmptyState } from '#/components/states/EmptyState'
import { ErrorState } from '#/components/states/ErrorState'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import { EVENT_NAMES } from '#/server/events/names'
import { funnelIsEmpty, weekStartOf } from '../funnelView'
import { STEP_NAMES } from '../labels'
import { FunnelSkeleton } from './FunnelSkeleton'
import type { FunnelWeek } from '../remote'

const CELL = 'border-b border-border px-2 py-2 tabular-nums'

/**
 * The weekly funnel: a week per row (newest first), a step per column in the funnel's order,
 * distinct accounts in each cell. On a narrow screen the table scrolls sideways in its own box,
 * which the keyboard can reach, with the week column kept in view.
 */
export function FunnelTable(props: {
  weeks: readonly FunnelWeek[] | undefined
  error: Error | null
  onRetry: () => void
}) {
  const titleId = useId()
  const { weeks } = props
  const dateOf = new Intl.DateTimeFormat(getLocale(), {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
  return (
    <section className="flex flex-col gap-3">
      <h2 id={titleId} className="text-lg font-semibold">
        {m.admin_funnel_title()}
      </h2>
      {weeks === undefined ? (
        props.error ? (
          <ErrorState
            message={m.admin_funnel_error()}
            onRetry={props.onRetry}
            align="center"
            className="bg-card rounded-xl border px-6 py-8"
          />
        ) : (
          <FunnelSkeleton />
        )
      ) : funnelIsEmpty(weeks) ? (
        <EmptyState
          icon={ChartColumn}
          text={m.admin_funnel_empty()}
          className="bg-card rounded-xl border"
        />
      ) : (
        <div
          role="region"
          aria-labelledby={titleId}
          tabIndex={0}
          className="bg-card focus-visible:ring-ring overflow-x-auto rounded-xl border outline-none focus-visible:ring-2"
        >
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">{m.admin_funnel_caption()}</caption>
            <thead className="text-muted-foreground text-xs">
              <tr>
                <th
                  scope="col"
                  className={`${CELL} bg-card sticky left-0 text-left font-medium`}
                >
                  {m.admin_funnel_week()}
                </th>
                {EVENT_NAMES.map((name) => (
                  <th
                    key={name}
                    scope="col"
                    className={`${CELL} text-right align-bottom font-medium`}
                  >
                    {STEP_NAMES[name]()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.map((week) => {
                const start = weekStartOf(week.week)
                return (
                  <tr key={week.week}>
                    <th
                      scope="row"
                      className={`${CELL} bg-card sticky left-0 text-left font-medium whitespace-nowrap`}
                    >
                      {week.week}{' '}
                      {start && (
                        <span className="text-muted-foreground block text-xs font-normal">
                          {m.admin_funnel_week_from({
                            date: dateOf.format(start),
                          })}
                        </span>
                      )}
                    </th>
                    {EVENT_NAMES.map((name) => (
                      <td
                        key={name}
                        className={`${CELL} text-right ${week.counts[name] === 0 ? 'text-muted-foreground' : ''}`}
                      >
                        {week.counts[name]}
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
