import { ChartColumn } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { EmptyState } from '#/components/states/EmptyState'
import { ErrorState } from '#/components/states/ErrorState'
import { m } from '#/paraglide/messages'
import { ALL_VISITS, funnelIsEmpty, visitsBy } from '../funnelView'
import { FunnelSkeleton } from './FunnelSkeleton'
import { FunnelTable } from './FunnelTable'
import { SignUpLoss } from './SignUpLoss'
import { VisitDetailsTable } from './VisitDetailsTable'
import { VisitFilters } from './VisitFilters'
import type { Funnel } from '../remote'

/**
 * The weekly funnel: visits without an account and accounts in one table, what the sign-up loses,
 * and the visits' steps in detail (the quiz round by round). The filters are for the visits.
 */
export function FunnelSection(props: {
  funnel: Funnel | undefined
  error: Error | null
  onRetry: () => void
}) {
  const titleId = useId()
  const { funnel } = props
  const [filter, setFilter] = useState(ALL_VISITS)
  const visits = useMemo(
    () => visitsBy(funnel?.guests ?? [], filter),
    [funnel, filter],
  )
  return (
    <section className="flex flex-col gap-4">
      <h2 id={titleId} className="text-lg font-semibold">
        {m.admin_funnel_title()}
      </h2>
      {funnel === undefined ? (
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
      ) : funnelIsEmpty(funnel) ? (
        <EmptyState
          icon={ChartColumn}
          text={m.admin_funnel_empty()}
          className="bg-card rounded-xl border"
        />
      ) : (
        <>
          <SignUpLoss funnel={funnel} />
          <VisitFilters filter={filter} onChange={setFilter} />
          <FunnelTable
            weeks={funnel.weeks}
            visits={visits}
            labelledBy={titleId}
          />
          <p className="text-muted-foreground text-sm text-pretty">
            {m.admin_funnel_note()}
          </p>
          <VisitDetailsTable weeks={funnel.weeks} visits={visits} />
        </>
      )}
    </section>
  )
}
