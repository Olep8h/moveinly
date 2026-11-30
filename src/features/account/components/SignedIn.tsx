import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { StyleSummary } from '#/features/taste/components/StyleSummary'
import { AccountManage } from './AccountManage'
import type { SessionUser } from '../session'

/** What a signed-in user sees on the account page: who they are, the way to the projects, signing out, their data. */
export function SignedIn(props: {
  user: SessionUser
  onSignOut: () => Promise<void>
  /** The last sign-out did not go through. */
  signOutFailed: boolean
}) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-pretty">
        {m.account_signed_in_as({ email: props.user.email })}
      </p>
      <p className="text-muted-foreground text-sm text-pretty">
        {m.account_signed_in_note()}
      </p>
      <StyleSummary userId={props.user.id} />
      <div className="flex gap-2">
        <Button asChild>
          <Link to="/projects">{m.account_to_projects()}</Link>
        </Button>
        <Button variant="secondary" onClick={() => void props.onSignOut()}>
          {m.account_sign_out()}
        </Button>
      </div>
      {props.signOutFailed ? (
        <p role="alert" className="text-destructive text-sm">
          {m.account_sign_out_failed()}
        </p>
      ) : null}
      <AccountManage user={props.user} />
    </div>
  )
}
