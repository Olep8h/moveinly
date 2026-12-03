import { ProjectsLink } from '#/components/layout/ProjectsLink'
import { Link } from '@tanstack/react-router'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { FeedbackButton } from '#/features/feedback/components/FeedbackButton'
import { AccountLink } from '#/features/account/components/AccountLink'
import { m } from '#/paraglide/messages'
import { LogoLink } from '#/features/account/components/LogoLink'

const NAV_LINK =
  'focus-visible:ring-ring rounded-sm text-sm outline-none focus-visible:ring-2'

/** The page's top bar: the app, the way to the projects, the account. (The country is in the sidebar.) */
export function CatalogHeader() {
  return (
    <header className="bg-card border-b">
      <div className="mx-auto flex min-h-14 max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-3">
        {/* Clear space around the logo: about the height of its "m". */}
        <LogoLink className="ring-offset-card" />
        <nav aria-label={m.catalog_nav_label()} className="flex gap-4">
          <ProjectsLink />
          <Link
            to="/catalog"
            aria-current="page"
            className={`font-medium ${NAV_LINK}`}
          >
            {m.catalog_link()}
          </Link>
        </nav>
        <div className="flex-1" />
        <AccountLink />
        <FeedbackButton />
        <LocaleSwitcher />
      </div>
    </header>
  )
}
