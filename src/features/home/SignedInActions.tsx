import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { ContinueLink } from './ContinueLink'
import { HOME_ACTION, HOME_ACTION_ROW } from './homeActionLabels'
import type { SessionUser } from '#/features/account/session'

/** The signed-in person's buttons: their projects, and the next step of "Getting started". */
export function SignedInActions({ user }: { user: SessionUser }) {
  return (
    <div className={HOME_ACTION_ROW}>
      <Button asChild size="lg" className={HOME_ACTION}>
        <Link to="/projects">{m.home_open_projects()}</Link>
      </Button>
      <ContinueLink user={user} />
    </div>
  )
}
