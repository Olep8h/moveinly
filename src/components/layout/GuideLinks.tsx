import { Link } from '@tanstack/react-router'
import { isMissingIn } from '#/lib/pageAddresses'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'

/** The home page's links to the guides its language has (one, in Czech, since 2026-12-17). */
export function GuideLinks() {
  if (isMissingIn('/floor-plan-online', getLocale())) return null
  return (
    <nav aria-label={m.guides_label()} className="border-t py-5 text-sm">
      <Link
        to="/floor-plan-online"
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm outline-none focus-visible:ring-2"
      >
        {m.guide_floor_plan()}
      </Link>
    </nav>
  )
}
