import { Link } from '@tanstack/react-router'
import { isMissingIn } from '#/lib/pageAddresses'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'

const GUIDES = [
  { to: '/floor-plan-online', name: m.guide_floor_plan },
  { to: '/will-it-fit', name: m.guide_furniture_fit },
  { to: '/interior-design-online', name: m.guide_interior_design },
] as const

/** The home page's links to the guides its language has (Czech ones, since 2026-12-17). */
export function GuideLinks() {
  const guides = GUIDES.filter(({ to }) => !isMissingIn(to, getLocale()))
  if (guides.length === 0) return null
  return (
    <nav
      aria-label={m.guides_label()}
      className="flex flex-wrap gap-x-6 gap-y-3 border-t py-5 text-sm"
    >
      {guides.map(({ to, name }) => (
        <Link
          key={to}
          to={to}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm outline-none focus-visible:ring-2"
        >
          {name()}
        </Link>
      ))}
    </nav>
  )
}
