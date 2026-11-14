import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { CircleUserRound } from 'lucide-react'
import { m } from '#/paraglide/messages'
import { SESSION_QUERY_KEY, fetchSession } from './session'

/** The way to the account page: the e-mail of whoever is signed in, or an offer to sign in. */
export function AccountLink() {
  const session = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: fetchSession,
    staleTime: 60_000,
  })
  return (
    <Link
      to="/account"
      className="text-muted-foreground hover:text-foreground focus-visible:ring-ring flex max-w-56 items-center gap-1.5 rounded-sm text-sm outline-none focus-visible:ring-2"
    >
      <CircleUserRound className="size-4 shrink-0" aria-hidden="true" />
      <span className="truncate">
        {session.data ? session.data.email : m.account_link_signed_out()}
      </span>
    </Link>
  )
}
