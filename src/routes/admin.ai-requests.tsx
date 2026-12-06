import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { AiRequestsScreen } from '#/features/admin/components/AiRequestsScreen'
import { aiRequestsSearchOf } from '#/features/admin/aiRequestsSearch'
import { PageLoading } from '#/features/projects/components/PageLoading'
import type { AiRequestsSearch } from '#/features/admin/aiRequestsSearch'

/**
 * The owner's access requests for "Plan from a picture". Linked only from the other owner's page.
 * To anyone but the owner the Worker's entry answers this path as one that does not exist
 * (`src/server/admin/gate.ts`), and the screen turns into the not-found page when the server says
 * "not found" to its request.
 */
export const Route = createFileRoute('/admin/ai-requests')({
  validateSearch: (search: Record<string, unknown>): AiRequestsSearch =>
    aiRequestsSearchOf(search),
  // No title here (see `/admin/feedback`): the screen names the tab once the server has said yes.
  head: () => ({ meta: [{ name: 'robots', content: 'noindex, nofollow' }] }),
  component: AiRequestsPage,
})

function AiRequestsPage() {
  const search = Route.useSearch()
  return (
    <ClientOnly fallback={<PageLoading />}>
      <AiRequestsScreen search={search} />
    </ClientOnly>
  )
}
