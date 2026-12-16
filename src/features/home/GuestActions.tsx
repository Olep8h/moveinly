import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import { noteStep } from '#/features/events/track'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { HOME_ACTION, HOME_ACTION_ROW } from './homeActionLabels'
import { SECOND_BUTTON_ATTRIBUTE } from './oneButtonMark'

/**
 * The guest's two buttons: the quiz, and signing in. They are in the prerendered page, but seen
 * only once the browser knows nobody is signed in (`isShown`); until then they keep their place.
 * Before React runs, the head's script and `styles.css` show them to a browser that remembers no
 * account (`guestMark.ts`); without JavaScript, the `<noscript>` rule does.
 */
export function GuestActions({ isShown }: { isShown: boolean }) {
  return (
    <div
      className={cn(HOME_ACTION_ROW, !isShown && 'invisible')}
      data-home-guest=""
    >
      <noscript>
        <style>{'[data-home-guest]{visibility:visible}'}</style>
      </noscript>
      <Button asChild className={HOME_ACTION}>
        <Link to="/style" onClick={() => noteStep('cta_clicked', 'home-style')}>
          {m.home_start_style()}
        </Link>
      </Button>
      <Button
        asChild
        variant="secondary"
        {...{ [SECOND_BUTTON_ATTRIBUTE]: '' }}
        className={cn('text-foreground', HOME_ACTION)}
      >
        <Link
          to="/account"
          search={{ next: '/projects' }}
          onClick={() => noteStep('cta_clicked', 'home-account')}
        >
          {m.home_have_account()}
        </Link>
      </Button>
    </div>
  )
}
