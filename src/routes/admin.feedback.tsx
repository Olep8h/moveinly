import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { AdminScreen } from '#/features/admin/components/AdminScreen'
import { adminSearchOf } from '#/features/admin/adminSearch'
import { PageLoading } from '#/features/projects/components/PageLoading'
import type { AdminSearch } from '#/features/admin/adminSearch'

/**
 * The owner's feedback list and weekly funnel. Linked from nowhere. To anyone but the owner the
 * Worker's entry answers this path as one that does not exist (`src/server/admin/gate.ts`), and
 * the screen turns into the not-found page when the server says "not found" to its requests.
 */
export const Route = createFileRoute('/admin/feedback')({
  validateSearch: (search: Record<string, unknown>): AdminSearch =>
    adminSearchOf(search),
  // No title here: the head is applied in the browser even where the page turns out not to be
  // there, and the tab would name it. The screen names the tab once the server has said yes.
  head: () => ({ meta: [{ name: 'robots', content: 'noindex, nofollow' }] }),
  component: AdminPage,
})

function AdminPage() {
  const search = Route.useSearch()
  return (
    <ClientOnly fallback={<PageLoading />}>
      <AdminScreen search={search} />
    </ClientOnly>
  )
}
