import { LogoLink } from '#/features/account/components/LogoLink'
import { cn } from '#/lib/utils'
import type { ReactNode } from 'react'

/**
 * A page's header: the logo, the page's links (`nav`: the projects, the catalogue...) and the
 * tools (`tools`: the account, feedback, the language). One layout for every page (mobile audit,
 * finding 13). On a phone a page's one link stands on the logo's row, beside it (owner,
 * 2026-12-17); several links (`hasNavRow`), or a screen under 360 px, give them a row of their own
 * under it. From 640 px one row, the links beside the tools (`navAt="end"`) or the logo (`"start"`).
 * The links come before the tools in the page, so the keyboard meets them in the same order at
 * every width.
 */
export function SiteHeader(props: {
  nav?: ReactNode
  /** Names the links as a navigation landmark; without it they are a plain group. */
  navLabel?: string
  navAt?: 'start' | 'end'
  /** On a phone the links have a row of their own: there are too many for the logo's. */
  hasNavRow?: boolean
  tools: ReactNode
  className?: string
  logoClassName?: string
}) {
  const navAt = props.navAt ?? 'end'
  const isOneRow = !props.hasNavRow
  const navClass = cn(
    'col-span-2 row-start-2 flex flex-wrap items-center gap-x-4 gap-y-1',
    navAt === 'end' ? 'sm:ml-auto' : 'sm:ml-3',
    // On the logo's row a link is as tall as the buttons beside it.
    isOneRow &&
      'min-[360px]:max-sm:[&>a]:flex min-[360px]:max-sm:[&>a]:min-h-11 min-[360px]:max-sm:[&>a]:items-center',
  )
  return (
    <header
      className={cn(
        'grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 py-5 sm:flex sm:gap-x-3',
        isOneRow && 'min-[360px]:flex min-[360px]:gap-x-3 max-sm:py-3',
        props.className,
      )}
    >
      <LogoLink className={props.logoClassName} />
      {props.nav &&
        (props.navLabel ? (
          <nav aria-label={props.navLabel} className={navClass}>
            {props.nav}
          </nav>
        ) : (
          <div className={navClass}>{props.nav}</div>
        ))}
      <div
        className={cn(
          'col-start-2 row-start-1 flex items-center justify-end gap-2 sm:gap-3',
          isOneRow && 'max-sm:ml-auto max-sm:gap-1',
          navAt === 'start' && 'sm:ml-auto',
          !props.nav && 'sm:ml-auto',
        )}
      >
        {props.tools}
      </div>
    </header>
  )
}
