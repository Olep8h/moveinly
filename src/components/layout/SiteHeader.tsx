import { LogoLink } from '#/features/account/components/LogoLink'
import { cn } from '#/lib/utils'
import type { ReactNode } from 'react'

/**
 * A page's header: the logo, the page's links (`nav`: the projects, the catalogue...) and the
 * tools (`tools`: the account, feedback, the language). One layout for every page (mobile audit,
 * finding 13): on a phone two rows, the logo and the tools on the first, the links under them; from
 * 640 px one row, the links beside the tools (`navAt="end"`) or beside the logo (`"start"`).
 * The links come before the tools in the page, so the keyboard meets them in the same order at
 * every width.
 */
export function SiteHeader(props: {
  nav?: ReactNode
  /** Names the links as a navigation landmark; without it they are a plain group. */
  navLabel?: string
  navAt?: 'start' | 'end'
  tools: ReactNode
  className?: string
  logoClassName?: string
}) {
  const navAt = props.navAt ?? 'end'
  const navClass = cn(
    'col-span-2 row-start-2 flex flex-wrap items-center gap-x-4 gap-y-1',
    navAt === 'end' ? 'sm:ml-auto' : 'sm:ml-3',
  )
  return (
    <header
      className={cn(
        'grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 py-5 sm:flex sm:gap-x-3',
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
          navAt === 'start' && 'sm:ml-auto',
          !props.nav && 'sm:ml-auto',
        )}
      >
        {props.tools}
      </div>
    </header>
  )
}
