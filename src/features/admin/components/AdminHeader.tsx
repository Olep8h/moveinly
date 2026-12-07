import { Link } from '@tanstack/react-router'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { LogoLink } from '#/features/account/components/LogoLink'
import { m } from '#/paraglide/messages'

const LINK =
  'rounded-md px-2.5 py-1.5 text-sm font-medium text-muted-foreground outline-none hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:bg-secondary aria-[current=page]:text-foreground'

/** The owner's pages share this header: the logo, a link to each owner's page, the languages. */
export function AdminHeader() {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-5">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <LogoLink />
        <nav aria-label={m.admin_nav_label()}>
          <ul className="flex flex-wrap gap-1">
            <li>
              <Link
                to="/admin/feedback"
                search={{
                  topic: undefined,
                  country: undefined,
                  state: undefined,
                }}
                className={LINK}
              >
                {m.admin_title()}
              </Link>
            </li>
            <li>
              <Link
                to="/admin/ai-requests"
                search={{ state: undefined, owner: undefined }}
                className={LINK}
              >
                {m.admin_nav_ai()}
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <LocaleSwitcher />
    </header>
  )
}
