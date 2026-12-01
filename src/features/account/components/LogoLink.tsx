import { Link } from '@tanstack/react-router'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { useSignedInUser } from '../useSignedInUser'

/**
 * The app's name in a page's header: the way home. For someone signed in, home is their projects;
 * for a guest (and while that is not known, as on the prerendered home page) the home page.
 */
export function LogoLink({ className }: { className?: string }) {
  const user = useSignedInUser()
  return (
    <Link
      to={user ? '/projects' : '/'}
      className={cn(
        'focus-visible:ring-ring rounded-sm font-semibold tracking-tight outline-none focus-visible:ring-2',
        className,
      )}
    >
      {m.app_name()}
    </Link>
  )
}
