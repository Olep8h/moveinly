import { Link } from '@tanstack/react-router'
import { CircleUserRound } from 'lucide-react'
import { Skeleton } from '#/components/states/Skeleton'
import { m } from '#/paraglide/messages'
import { useSignedInState } from '../useSignedInUser'

/**
 * The way to the account page: the e-mail of whoever is signed in, or an offer to sign in.
 * While that is not known yet a skeleton of the link's size holds its place, so "Sign in" never
 * flashes for someone who is signed in (review of 2026-11-30); when it could not be checked at
 * all, a plain "Account" (the page says why), never "Sign in" (audit of 2026-12-02, bug 8).
 */
export function AccountLink() {
  const { user, isPending, isUnknown } = useSignedInState()
  if (isPending)
    return (
      <span
        data-testid="account-link-skeleton"
        className="loading-state flex h-5 w-28 max-w-56 items-center"
      >
        <Skeleton className="h-4 w-full rounded-sm" />
      </span>
    )
  return (
    <Link
      to="/account"
      // On a phone the icon alone, in a box of 32 px (mobile audit, finding 6: at least 24 px
      // everywhere; on a touch screen its area is 44 px, `styles.css`).
      className="text-muted-foreground hover:text-foreground focus-visible:ring-ring flex max-w-56 items-center gap-1.5 rounded-sm text-sm outline-none focus-visible:ring-2 max-sm:size-8 max-sm:justify-center max-sm:rounded-md"
    >
      <CircleUserRound className="size-4 shrink-0" aria-hidden="true" />
      {/* On a phone the icon alone; the words stay its name. */}
      <span className="truncate max-sm:sr-only">
        {user
          ? user.email
          : isUnknown
            ? m.account_link_unknown()
            : m.account_link_signed_out()}
      </span>
    </Link>
  )
}
