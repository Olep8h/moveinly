import { useId } from 'react'
import { m } from '#/paraglide/messages'
import { DETAILED_STEPS } from '../funnelView'
import { GUEST_STEP_LABELS, detailLabel } from '../labels'
import { CountCell, FUNNEL_CELL } from './CountCell'
import type { FunnelWeek } from '../remote'

/** The last weeks side by side. */
const WEEKS_SHOWN = 4

/** The visits' steps that have details, a detail per row: the quiz is read down, round by round. */
export function VisitDetailsTable(props: {
  weeks: readonly FunnelWeek[]
  /** Visits by week and step (`visitsBy`). */
  visits: ReadonlyMap<string, ReadonlyMap<string, number>>
}) {
  const titleId = useId()
  const weeks = props.weeks.slice(0, WEEKS_SHOWN).map(({ week }) => week)
  return (
    <div className="flex flex-col gap-3">
      <h3 id={titleId} className="font-semibold">
        {m.admin_funnel_details()}
      </h3>
      <div
        role="region"
        aria-labelledby={titleId}
        tabIndex={0}
        className="bg-card focus-visible:ring-ring max-w-2xl overflow-x-auto rounded-xl border outline-none focus-visible:ring-2"
      >
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">
            {m.admin_funnel_details_caption()}
          </caption>
          <thead className="text-muted-foreground text-xs">
            <tr>
              <th
                scope="col"
                className={`${FUNNEL_CELL} text-left font-medium`}
              >
                {m.admin_funnel_step()}
              </th>
              {weeks.map((week) => (
                <th
                  key={week}
                  scope="col"
                  className={`${FUNNEL_CELL} text-right font-medium whitespace-nowrap`}
                >
                  {week}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DETAILED_STEPS.map(({ name, detail, key }) => (
              <tr key={key}>
                <th
                  scope="row"
                  className={`${FUNNEL_CELL} text-left font-normal`}
                >
                  {GUEST_STEP_LABELS[name]()}:{' '}
                  <span className="font-medium">{detailLabel(detail)}</span>
                </th>
                {weeks.map((week) => (
                  <CountCell
                    key={week}
                    count={props.visits.get(week)?.get(key) ?? 0}
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
