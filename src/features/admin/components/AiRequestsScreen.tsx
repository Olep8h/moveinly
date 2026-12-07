import { PageLoading } from '#/features/projects/components/PageLoading'
import { m } from '#/paraglide/messages'
import { useAiRequestsScreen } from '../useAiRequestsScreen'
import { AdminHeader } from './AdminHeader'
import { AdminNotFound } from './AdminNotFound'
import { AiAttemptsSection } from './AiAttemptsSection'
import { AiRequestsFilter } from './AiRequestsFilter'
import { AiRequestsList } from './AiRequestsList'
import { AiSpendSummary } from './AiSpendSummary'
import type { AiRequestsSearch } from '../aiRequestsSearch'

/**
 * The owner's access requests for "Plan from a picture": the month's spend on top, then the
 * requests with their filter, then the log of attempts with its account. Nothing of it is shown before the server has answered once; to
 * anyone but the owner it says "not found", and the app's not-found page shows instead.
 */
export function AiRequestsScreen(props: { search: AiRequestsSearch }) {
  const { view, filter, owner, changeFilter, changeOwner, requests, attempts } =
    useAiRequestsScreen(props.search)
  if (view === 'not-found') return <AdminNotFound />
  if (view === 'waiting') return <PageLoading />

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 sm:px-6">
      <AdminHeader />
      <main className="flex flex-1 flex-col gap-6 pt-4 pb-16">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">
            {m.admin_ai_title()}
          </h1>
          <p className="text-muted-foreground text-sm">{m.admin_only_you()}</p>
        </div>
        {requests.page !== undefined && (
          <AiSpendSummary
            spend={requests.page.spend}
            attemptsLeft={requests.page.attemptsLeft}
          />
        )}
        <section
          aria-label={m.admin_ai_caption()}
          className="flex flex-col gap-4"
        >
          <AiRequestsFilter filter={filter} onChange={changeFilter} />
          <AiRequestsList
            filter={filter}
            rows={requests.rows}
            limit={requests.page?.limit ?? null}
            error={requests.error}
            onRetry={requests.refetch}
            onDecide={requests.decide}
            busyOwnerId={requests.busyOwnerId}
            savedEmail={requests.savedEmail}
            failed={requests.failed}
          />
        </section>
        <AiAttemptsSection
          owner={owner}
          options={attempts.options}
          onOwnerChange={changeOwner}
          rows={attempts.rows}
          limit={attempts.limit}
          error={attempts.error}
          onRetry={attempts.refetch}
        />
      </main>
    </div>
  )
}
