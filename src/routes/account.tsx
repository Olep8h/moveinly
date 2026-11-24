import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { AccountScreen } from '#/features/account/components/AccountScreen'
import { safeNextPath } from '#/features/account/nextPath'
import { PageLoading } from '#/features/projects/components/PageLoading'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/account')({
  // `next`: where to go once signed in (a path of this app; anything else is ignored). Always set,
  // even to undefined: the root route passes the raw search on, and an unchecked `next` would win.
  validateSearch: (search: Record<string, unknown>): { next?: string } => ({
    next: safeNextPath(search.next) ?? undefined,
  }),
  head: () => ({
    meta: [{ title: `${m.account_title()} · ${m.app_name()}` }],
  }),
  // Who is signed in is known to the browser's session, not while the page is rendered on the server.
  component: AccountPage,
})

function AccountPage() {
  const { next } = Route.useSearch()
  return (
    <ClientOnly fallback={<PageLoading />}>
      <AccountScreen next={safeNextPath(next)} />
    </ClientOnly>
  )
}
