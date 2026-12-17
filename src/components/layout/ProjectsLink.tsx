import { Link } from '@tanstack/react-router'
import { noteStep } from '#/features/events/track'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'

/**
 * "Projects" in a page's header: the way to the projects (owner, 2026-12-02; the logo leads home).
 * The same for everyone, so a prerendered header needs no session: a guest lands on the welcome.
 */
export function ProjectsLink({
  isCurrent = false,
  className,
}: {
  isCurrent?: boolean
  className?: string
}) {
  return (
    <Link
      to="/projects"
      onClick={() => noteStep('project_start_clicked', 'header')}
      aria-current={isCurrent ? 'page' : undefined}
      className={cn(
        'focus-visible:ring-ring rounded-sm text-sm outline-none focus-visible:ring-2',
        isCurrent
          ? 'font-medium'
          : 'text-muted-foreground hover:text-foreground',
        className,
      )}
    >
      {m.nav_projects()}
    </Link>
  )
}
