import { Link } from '@tanstack/react-router'
import { CircleUserRound } from 'lucide-react'
import { m } from '#/paraglide/messages'
import { useSignedInUser } from '../useSignedInUser'

/** The way to the account page: the e-mail of whoever is signed in, or an offer to sign in. */
export function AccountLink() {
  const user = useSignedInUser()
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
