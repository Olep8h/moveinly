import { Link } from '@tanstack/react-router'
import { m } from '#/paraglide/messages'

const LINK =
  'text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm outline-none focus-visible:ring-2'

/** The footer of public pages: the privacy policy and the terms of use. Same for everyone (prerendered pages use it). */
export function LegalLinks() {
  return (
    <footer className="border-t py-5 text-sm">
      <nav
        aria-label={m.legal_nav_label()}
        className="flex flex-wrap gap-x-5 gap-y-2"
      >
        <Link to="/privacy" className={LINK}>
          {m.legal_privacy()}
        </Link>
        <Link to="/terms" className={LINK}>
          {m.legal_terms()}
        </Link>
      </nav>
    </footer>
  )
}
