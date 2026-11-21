import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { AccountScreen } from '#/features/account/components/AccountScreen'
import { PageLoading } from '#/features/projects/components/PageLoading'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/account')({
  head: () => ({
    meta: [{ title: `${m.account_title()} · ${m.app_name()}` }],
  }),
  // Who is signed in is known to the browser's session, not while the page is rendered on the server.
  component: () => (
    <ClientOnly fallback={<PageLoading />}>
      <AccountScreen />
    </ClientOnly>
  ),
})
