import { ProjectsLink } from '#/components/layout/ProjectsLink'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { m } from '#/paraglide/messages'
import { useAccountSession } from '../useAccountSession'
import { useReturnAfterSignIn } from '../useReturnAfterSignIn'
import { AccountSkeleton } from './AccountSkeleton'
import { SessionUnknown } from './SessionUnknown'
import { SignInForm } from './SignInForm'
import { SignedIn } from './SignedIn'
import { LogoLink } from './LogoLink'
import type { SignInMode } from '../useSignInForm'

/**
 * Signing in, creating an account and signing out. An account is optional: it keeps projects on every device.
 * `next` is where to go once signed in (already checked to be a path of this app); `keepTaste`:
 * the sign-in was started from a kept quiz result's buttons (`keep=taste`), and saves it.
 * `mode` is the form it opens on (`mode=sign-up`: "Create account"). `isForCountry`: sent from
 * the catalogue to change the country for prices (`focus=country`): the page does not go on to
 * `next` by itself, it offers the way back next to the setting.
 */
export function AccountScreen(props: {
  next: string | null
  keepTaste: boolean
  mode: SignInMode
  isForCountry: boolean
}) {
  const session = useAccountSession(props.keepTaste)
  useReturnAfterSignIn(session.user, props.isForCountry ? null : props.next)
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6">
      <header className="flex items-center justify-between py-5">
        <LogoLink />
        <div className="flex items-center gap-3">
          <ProjectsLink />
          <LocaleSwitcher />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col gap-6 pt-10 pb-16">
        <h1 className="text-3xl font-semibold tracking-tight">
          {m.account_title()}
        </h1>
        {session.isPending ? (
          <AccountSkeleton />
        ) : session.isUnknown ? (
          <SessionUnknown />
        ) : session.user ? (
          <SignedIn
            user={session.user}
            onSignedOut={session.refresh}
            country={props.isForCountry ? { back: props.next } : null}
          />
        ) : (
          <SignInForm
            onDone={session.refresh}
            next={props.next}
            keepTaste={props.keepTaste}
            mode={props.mode}
            isForCountry={props.isForCountry}
          />
        )}
      </main>
    </div>
  )
}
