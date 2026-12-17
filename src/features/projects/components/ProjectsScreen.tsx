import { SiteHeader } from '#/components/layout/SiteHeader'
import { Link } from '@tanstack/react-router'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { FeedbackButton } from '#/features/feedback/components/FeedbackButton'
import { AccountLink } from '#/features/account/components/AccountLink'
import { SessionUnknown } from '#/features/account/components/SessionUnknown'
import { m } from '#/paraglide/messages'
import { useOwnedStorage } from '../useOwnedStorage'
import { ProjectCardsSkeleton } from './ProjectCardsSkeleton'
import { ProjectsMain } from './ProjectsMain'
import { SignedOutWelcome } from './SignedOutWelcome'

/**
 * The signed-in account's projects in this browser; signed out, the welcome.
 * Browser only (it reads IndexedDB): render it inside `ClientOnly`.
 */
export function ProjectsScreen() {
  const storage = useOwnedStorage()
  if (storage.state === 'signed-out') return <SignedOutWelcome />

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6">
      <SiteHeader
        hasNavRow
        nav={
          <>
            <Link
              to="/catalog"
              className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm text-sm outline-none focus-visible:ring-2"
            >
              {m.catalog_link()}
            </Link>
            {storage.state === 'ready' && (
              <Link
                to="/style"
                className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm text-sm outline-none focus-visible:ring-2"
              >
                {m.style_projects_link()}
              </Link>
            )}
          </>
        }
        tools={
          <>
            <AccountLink />
            <FeedbackButton />
            <LocaleSwitcher />
          </>
        }
      />

      {storage.state === 'ready' ? (
        <ProjectsMain storage={storage} />
      ) : (
        <main className="flex flex-1 flex-col gap-6 pt-6 pb-16">
          {/* The title keeps its place while it is asked who is signed in, or when that failed. */}
          <h1 className="text-3xl font-semibold tracking-tight">
            {m.projects_title()}
          </h1>
          <div className="@container">
            {storage.state === 'unknown' ? (
              <SessionUnknown
                align="center"
                className="bg-card rounded-xl border px-6 py-8"
              />
            ) : (
              <ProjectCardsSkeleton />
            )}
          </div>
        </main>
      )}
    </div>
  )
}
