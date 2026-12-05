import { BrandSymbol } from '#/components/brand/BrandSymbol'
import { cn } from '#/lib/utils'

/**
 * H4: the brand's symbol in the middle of a real wait (a project being opened, the 3D view
 * loading), inside a `LoadingState`, which shows it only after 300 ms and tells screen readers what
 * loads. It breathes slowly while the wait goes on (a loading indicator may move longer than 5 s:
 * `docs/DESIGN.md`, "Motion"); under reduced motion it stands still. Not a splash screen.
 */
export function LoadingMark(props: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'text-foreground/15 pointer-events-none absolute inset-0 flex items-center justify-center',
        props.className,
      )}
    >
      <BrandSymbol
        size={48}
        className="motion-safe:animate-[loading-mark_1.6s_var(--ease-move)_infinite_alternate]"
      />
    </div>
  )
}
