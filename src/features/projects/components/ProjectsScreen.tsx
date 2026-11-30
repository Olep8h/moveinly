import { Link } from '@tanstack/react-router'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { AccountLink } from '#/features/account/components/AccountLink'
import { m } from '#/paraglide/messages'
import { useOwnedStorage } from '../useOwnedStorage'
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
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-5">
        <Link
          to="/"
          className="focus-visible:ring-ring rounded-sm text-lg font-semibold tracking-tight outline-none focus-visible:ring-2"
        >
          {m.app_name()}
        </Link>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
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
          <AccountLink />
          <LocaleSwitcher />
        </div>
      </header>

      {storage.state === 'ready' ? (
        <ProjectsMain storage={storage} />
      ) : (
        <main className="flex flex-1 flex-col gap-6 pt-6 pb-16">
          {/* The title keeps its place while it is asked who is signed in. */}
          <h1 className="text-3xl font-semibold tracking-tight">
            {m.projects_title()}
          </h1>
          <p role="status" className="text-muted-foreground">
            {m.projects_loading()}
          </p>
        </main>
      )}
    </div>
  )
}
