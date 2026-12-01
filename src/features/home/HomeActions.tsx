import { ActionsSizer } from './ActionsSizer'
import { GuestActions } from './GuestActions'
import { SignedInActions } from './SignedInActions'
import { useHomeVisitor } from './useHomeVisitor'
import { useGuestMarkCleared } from './useGuestMarkCleared'

/**
 * The buttons under the steps: the guest's two, or the signed-in person's own. Both sets (and the
 * never-seen sizer) share one grid cell, so the box keeps one size whoever is there, also while
 * that is not known yet: the prerendered page is the same for everyone, and nothing shifts.
 */
export function HomeActions() {
  const { visitor, user } = useHomeVisitor()
  useGuestMarkCleared(visitor !== 'unknown')
  return (
    <div className="grid" data-testid="home-actions">
      <ActionsSizer />
      <GuestActions isShown={visitor === 'guest'} />
      {user && <SignedInActions user={user} />}
    </div>
  )
}
