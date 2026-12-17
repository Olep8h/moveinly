import { SiteHeader } from '#/components/layout/SiteHeader'
import { ProjectsLink } from '#/components/layout/ProjectsLink'
import { Link } from '@tanstack/react-router'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { FeedbackButton } from '#/features/feedback/components/FeedbackButton'
import { AccountLink } from '#/features/account/components/AccountLink'
import { m } from '#/paraglide/messages'

const NAV_LINK =
  'focus-visible:ring-ring rounded-sm text-sm outline-none focus-visible:ring-2'

/** The page's top bar: the app, the way to the projects, the account. (The country is in the sidebar.) */
export function CatalogHeader() {
  return (
    // The full-width band; the header itself is `SiteHeader` inside it.
    <div className="bg-card border-b">
      {/* Clear space around the logo: about the height of its "m". */}
      <SiteHeader
        className="mx-auto min-h-14 max-w-7xl px-6 py-3"
        logoClassName="ring-offset-card"
        navLabel={m.catalog_nav_label()}
        navAt="start"
        hasNavRow
        nav={
          <>
            <ProjectsLink />
            <Link
              to="/catalog"
              aria-current="page"
              className={`font-medium ${NAV_LINK}`}
            >
              {m.catalog_link()}
            </Link>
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
    </div>
  )
}
