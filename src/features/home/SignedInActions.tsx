import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { ContinueLink } from './ContinueLink'
import { useHomeContinue } from './useHomeContinue'
import { useOneButtonMark } from './useOneButtonMark'
import { HOME_ACTION, HOME_SIGNED_IN_ROW } from './homeActionLabels'
import type { SessionUser } from '#/features/account/session'

/** The signed-in person's buttons: their projects, and the next step of "Getting started". */
export function SignedInActions({ user }: { user: SessionUser }) {
  const step = useHomeContinue(user)
  useOneButtonMark(step)
  return (
    <div className={HOME_SIGNED_IN_ROW}>
      <Button asChild className={HOME_ACTION}>
        <Link to="/projects">{m.home_open_projects()}</Link>
      </Button>
      {step && <ContinueLink step={step} />}
    </div>
  )
}
