import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { accountModeOf } from '#/features/account/accountMode'
import { AccountScreen } from '#/features/account/components/AccountScreen'
import { safeNextPath } from '#/features/account/nextPath'
import { PageLoading } from '#/features/projects/components/PageLoading'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/account')({
  // `next`: where to go once signed in (a path of this app; anything else is ignored). Always set,
  // even to undefined: the root route passes the raw search on, and an unchecked `next` would win.
  // `keep=taste`: the sign-in was started from a kept quiz result's buttons, and saves it.
  // `mode=sign-up`: open on "Create account" (anything else opens on "Sign in").
  // `focus=country`: sent to change the country for prices; the page stays, with a way back to `next`.
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    next?: string
    keep?: 'taste'
    mode?: 'sign-up'
    focus?: 'country'
  } => ({
    next: safeNextPath(search.next) ?? undefined,
    keep: search.keep === 'taste' ? 'taste' : undefined,
    mode: accountModeOf(search.mode) === 'sign-up' ? 'sign-up' : undefined,
    focus: search.focus === 'country' ? 'country' : undefined,
  }),
  head: () => ({
    meta: [{ title: `${m.account_title()} · ${m.app_name()}` }],
  }),
  // Who is signed in is known to the browser's session, not while the page is rendered on the server.
  component: AccountPage,
})

function AccountPage() {
  const { next, keep, mode, focus } = Route.useSearch()
  return (
    <ClientOnly fallback={<PageLoading />}>
      <AccountScreen
        next={safeNextPath(next)}
        keepTaste={keep === 'taste'}
        mode={accountModeOf(mode)}
        isForCountry={focus === 'country'}
      />
    </ClientOnly>
  )
}
