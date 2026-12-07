import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { AiAccessSection } from '#/features/aiAccess/components/AiAccessSection'
import { StyleSummary } from '#/features/taste/components/StyleSummary'
import { useSignOut } from '../useSignOut'
import { AccountManage } from './AccountManage'
import { MarketSetting } from './MarketSetting'
import { SignOutDialog } from './SignOutDialog'
import type { SessionUser } from '../session'

/**
 * What a signed-in user sees on the account page: who they are, the way to the projects, signing
 * out, the country for the catalogue's prices, access to "Plan from a picture", their data.
 */
export function SignedIn(props: {
  user: SessionUser
  /** Runs once the user is signed out. */
  onSignedOut: () => Promise<unknown>
  /** Sent to change the country for prices: the setting takes the focus; `back` leads back. */
  country: { back: string | null } | null
}) {
  const signOut = useSignOut(props.user, props.onSignedOut)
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
        <Button
          variant="secondary"
          disabled={signOut.isBusy}
          onClick={() => void signOut.start()}
        >
          {m.account_sign_out()}
        </Button>
      </div>
      {signOut.failed ? (
        <p role="alert" className="text-destructive text-sm">
          {m.account_sign_out_failed()}
        </p>
      ) : null}
      <MarketSetting
        userId={props.user.id}
        hasFocus={props.country !== null}
        back={props.country?.back ?? null}
      />
      <AiAccessSection userId={props.user.id} />
      <AccountManage user={props.user} />
      <SignOutDialog
        unsent={signOut.unsent}
        now={signOut.askedAt}
        isBusy={signOut.isBusy}
        onTryAgain={() => void signOut.tryAgain()}
        onKeep={() => void signOut.signOutKeepingThem()}
        onStay={signOut.stay}
      />
    </div>
  )
}
