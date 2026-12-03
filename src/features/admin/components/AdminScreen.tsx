import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { LogoLink } from '#/features/account/components/LogoLink'
import { PageLoading } from '#/features/projects/components/PageLoading'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import { countryOptions } from '../feedbackView'
import { useAdminScreen } from '../useAdminScreen'
import { AdminNotFound } from './AdminNotFound'
import { FeedbackFilters } from './FeedbackFilters'
import { FeedbackList } from './FeedbackList'
import { FunnelTable } from './FunnelTable'
import type { AdminSearch } from '../adminSearch'

/**
 * The owner's page: the feedback list with its filters, then the weekly funnel. Nothing of it is
 * shown before the server has answered once: to anyone but the owner it says "not found", and
 * the page shows the app's not-found page instead (the server already sends that page to anyone else).
 */
export function AdminScreen(props: { search: AdminSearch }) {
  const { view, filters, list, funnel } = useAdminScreen(props.search)
  if (view === 'not-found') return <AdminNotFound />
  if (view === 'waiting') return <PageLoading />

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-5">
        <LogoLink />
        <LocaleSwitcher />
      </header>
      <main className="flex flex-1 flex-col gap-8 pt-4 pb-16">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">
            {m.admin_title()}
          </h1>
          <p className="text-muted-foreground text-sm">{m.admin_only_you()}</p>
        </div>
        <section aria-label={m.admin_title()} className="flex flex-col gap-4">
          <FeedbackFilters
            filter={filters.filter}
            countries={countryOptions(
              list.countryRows ?? [],
              filters.filter.country,
              getLocale(),
            )}
            onChange={filters.change}
          />
          <FeedbackList
            filter={filters.filter}
            rows={list.rows}
            limit={list.limit}
            error={list.error}
            onRetry={list.refetch}
            onMarkDone={list.markDone}
            doneFailed={list.failedId !== null}
            doneJustNow={list.lastDoneId !== null}
          />
        </section>
        <FunnelTable
          weeks={funnel.weeks}
          error={funnel.error}
          onRetry={funnel.refetch}
        />
      </main>
    </div>
  )
}
