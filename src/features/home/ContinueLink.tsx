import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { continuePlaceOf } from './visitor'
import { CONTINUE_LABEL, HOME_ACTION } from './homeActionLabels'
import { useHomeContinue } from './useHomeContinue'
import type { SessionUser } from '#/features/account/session'

/**
 * "Continue: <the next step>", straight to where it is done; nothing while the step is not known,
 * or when "Getting started" is finished or hidden. The quiz comes back to the projects.
 */
export function ContinueLink({ user }: { user: SessionUser }) {
  const step = useHomeContinue(user)
  if (step === undefined || step === null) return null
  const label = CONTINUE_LABEL[step]()
  const place = continuePlaceOf(step)
  return (
    <Button
      asChild
      size="lg"
      variant="secondary"
      className={cn('text-foreground', HOME_ACTION)}
    >
      {place === 'quiz' ? (
        <Link to="/style" search={{ next: '/projects' }}>
          {label}
        </Link>
      ) : place === 'catalogue' ? (
        <Link to="/catalog">{label}</Link>
      ) : (
        <Link to="/editor">{label}</Link>
      )}
    </Button>
  )
}
