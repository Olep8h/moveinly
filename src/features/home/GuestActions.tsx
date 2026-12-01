import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { HOME_ACTION, HOME_ACTION_ROW } from './homeActionLabels'

/**
 * The guest's two buttons: the quiz, and signing in. They are in the prerendered page, but seen
 * only once the browser knows nobody is signed in (`isShown`); until then they keep their place.
 */
export function GuestActions({ isShown }: { isShown: boolean }) {
  return (
    <div className={cn(HOME_ACTION_ROW, !isShown && 'invisible')}>
      <Button asChild size="lg" className={HOME_ACTION}>
        <Link to="/style">{m.home_start_style()}</Link>
      </Button>
      <Button
        asChild
        size="lg"
        variant="secondary"
        className={cn('text-foreground', HOME_ACTION)}
      >
        <Link to="/account" search={{ next: '/projects' }}>
          {m.home_have_account()}
        </Link>
      </Button>
    </div>
  )
}
