import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { continuePlaceOf } from './visitor'
import { CONTINUE_LABEL, HOME_ACTION } from './homeActionLabels'
import type { GettingStartedStep } from '#/features/projects/gettingStarted'

/**
 * "Continue: <the next step>", straight to where it is done. The quiz comes back to the projects.
 */
export function ContinueLink({ step }: { step: GettingStartedStep }) {
  const label = CONTINUE_LABEL[step]()
  const place = continuePlaceOf(step)
  return (
    <Button
      asChild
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
