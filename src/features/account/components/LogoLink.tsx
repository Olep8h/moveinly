import { Link } from '@tanstack/react-router'
import { BrandSymbol } from '#/components/brand/BrandSymbol'
import { Wordmark } from '#/components/brand/Wordmark'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { useSignedInUser } from '../useSignedInUser'

/**
 * The logo in a page's header: the way home. For someone signed in, home is their projects; for a
 * guest (and while that is not known, as on the prerendered home page) the home page.
 *
 * `page` (a page's header): the full wordmark, 28 px tall (127 px wide), where the name in text
 * used to be; on a phone the small cut, 24 px tall. `compact` (the editor's bar): the small cut,
 * 20 px tall, from 1024 px up; below, the symbol, 24 px square, so the bar keeps room beside the
 * Plan / 3D switch in its middle. Under 120 px wide the brand asks for the small cut (`docs/brand/GUIDELINES.md`).
 * The cut is chosen by CSS, so the box is right from the first paint, also on the prerendered page.
 */
export function LogoLink({
  variant = 'page',
  className,
}: {
  variant?: 'page' | 'compact'
  className?: string
}) {
  const user = useSignedInUser()
  return (
    <Link
      to={user ? '/projects' : '/'}
      aria-label={m.app_name()}
      className={cn(
        'focus-visible:ring-ring text-primary inline-flex shrink-0 items-center rounded-sm outline-none hover:opacity-80 focus-visible:ring-2',
        variant === 'page' ? 'h-7' : 'h-6',
        className,
      )}
    >
      {variant === 'page' ? (
        <>
          <Wordmark cut="full" height={28} className="hidden sm:block" />
          <Wordmark cut="small" height={24} className="sm:hidden" />
        </>
      ) : (
        <>
          <Wordmark cut="small" height={20} className="hidden lg:block" />
          <BrandSymbol size={24} className="lg:hidden" />
        </>
      )}
    </Link>
  )
}
