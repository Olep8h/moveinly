import { Link } from '@tanstack/react-router'
import { CircleUserRound } from 'lucide-react'
import { m } from '#/paraglide/messages'
import { useSignedInState } from '../useSignedInUser'

/**
 * The way to the account page: the e-mail of whoever is signed in, or an offer to sign in.
 * While that is not known yet the place stays empty, so "Sign in" never flashes for someone
 * who is signed in (review of 2026-11-30).
 */
export function AccountLink() {
  const { user, isPending } = useSignedInState()
  if (isPending)
    return <span aria-hidden="true" className="block h-5 w-24 max-w-56" />
  return (
    <Link
      to="/account"
      className="text-muted-foreground hover:text-foreground focus-visible:ring-ring flex max-w-56 items-center gap-1.5 rounded-sm text-sm outline-none focus-visible:ring-2"
    >
      <CircleUserRound className="size-4 shrink-0" aria-hidden="true" />
      <span className="truncate">
        {user ? user.email : m.account_link_signed_out()}
      </span>
    </Link>
  )
}
