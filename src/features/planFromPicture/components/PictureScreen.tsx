import { Link } from '@tanstack/react-router'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { LoadingState } from '#/components/states/LoadingState'
import { LogoLink } from '#/features/account/components/LogoLink'
import { SessionUnknown } from '#/features/account/components/SessionUnknown'
import { SignedOutWelcome } from '#/features/projects/components/SignedOutWelcome'
import { useOwnedStorage } from '#/features/projects/useOwnedStorage'
import { m } from '#/paraglide/messages'
import { PictureMain } from './PictureMain'

/**
 * "How do you want to start?" and the guided page of "Plan from a picture": a new project, or the
 * empty one named by `into`; `draft` is a reading to come back to. Signed out, the welcome.
 * Browser only (projects and kept pictures live in IndexedDB).
 */
export function PictureScreen(props: { into?: string; draft?: string }) {
  const storage = useOwnedStorage()
  if (storage.state === 'signed-out') return <SignedOutWelcome />
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-5">
        <LogoLink />
        <div className="flex items-center gap-3">
          <Link
            to="/projects"
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm text-sm outline-none focus-visible:ring-2"
          >
            {m.picture_back_to_projects()}
          </Link>
          <LocaleSwitcher />
        </div>
      </header>
      {storage.state === 'ready' ? (
        <PictureMain
          // A new account signed in here starts its own page.
          key={storage.user.id}
          storage={storage}
          into={props.into}
          draft={props.draft}
        />
      ) : (
        <main className="flex flex-1 flex-col gap-6 pt-6 pb-16">
          <h1 className="text-3xl font-semibold tracking-tight">
            {m.picture_entry_title()}
          </h1>
          {storage.state === 'unknown' ? (
            <SessionUnknown
              align="center"
              className="bg-card rounded-xl border px-6 py-8"
            />
          ) : (
            <LoadingState />
          )}
        </main>
      )}
    </div>
  )
}
