import { Link } from '@tanstack/react-router'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { AccountLink } from '#/features/account/components/AccountLink'
import { m } from '#/paraglide/messages'
import { MarketSwitch } from './MarketSwitch'
import type { CatalogueMarket } from '../catalogueQuery'

const NAV_LINK =
  'focus-visible:ring-ring rounded-sm text-sm outline-none focus-visible:ring-2'

/** The page's top bar: the app, the way to the projects, the country of the shops, the account. */
export function CatalogHeader(props: {
  market: CatalogueMarket | null
  /** Null when signed out: the country is the account's choice. */
  onChooseMarket: ((market: CatalogueMarket) => void) | null
}) {
  return (
    <header className="bg-card border-b">
      <div className="mx-auto flex min-h-14 max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-2">
        <Link
          to="/"
          className="focus-visible:ring-ring rounded-sm text-base font-semibold tracking-tight outline-none focus-visible:ring-2"
        >
          {m.app_name()}
        </Link>
        <nav aria-label={m.catalog_nav_label()} className="flex gap-4">
          <Link
            to="/projects"
            className={`text-muted-foreground hover:text-foreground ${NAV_LINK}`}
          >
            {m.catalog_nav_projects()}
          </Link>
          <Link
            to="/catalog"
            aria-current="page"
            className={`font-medium ${NAV_LINK}`}
          >
            {m.catalog_link()}
          </Link>
        </nav>
        <div className="flex-1" />
        {props.onChooseMarket && (
          <MarketSwitch market={props.market} onChoose={props.onChooseMarket} />
        )}
        <AccountLink />
        <LocaleSwitcher />
      </div>
    </header>
  )
}
