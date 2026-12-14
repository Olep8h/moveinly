import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'
import { ErrorState } from '#/components/states/ErrorState'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { SkeletonRows } from './SkeletonRows'
import type { KeyboardEvent } from 'react'

/**
 * "Find in catalogue" while its panel's own code is not there: the panel's frame with skeletons
 * while it loads, or, when it could not be loaded (offline), one sentence and "Try again". Escape
 * closes it, as it closes the panel, and the code that comes later opens nothing. Not part of the
 * panel's chunk, which is what is waited for.
 */
export function FinderFrame(props: {
  hasFailed: boolean
  onRetry: () => void
  onClose: () => void
}) {
  const titleId = useId()
  const ref = useRef<HTMLElement>(null)
  // The focus is in the frame from the start, and again when "Try again" goes with the focus on it.
  useEffect(() => {
    if (!ref.current?.contains(document.activeElement))
      ref.current?.focus({ preventScroll: true })
  }, [props.hasFailed])
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return
    // The editor's own Escape (which clears the selection) must not run too.
    event.preventDefault()
    event.stopPropagation()
    props.onClose()
  }
  return (
    <section
      ref={ref}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className="animate-screen-in bg-card absolute inset-y-0 right-0 z-30 flex w-[min(28rem,100%)] flex-col border-l shadow-lg outline-none"
    >
      <div className="flex items-start gap-2 border-b px-5 py-4">
        <h2 id={titleId} className="flex-1 text-base font-semibold">
          {m.catalogue_find()}
        </h2>
        <Button
          variant="ghost"
          size="icon"
          aria-label={m.catalogue_close()}
          title={`${m.catalogue_close()} (Esc)`}
          onClick={props.onClose}
        >
          <X />
        </Button>
      </div>
      {props.hasFailed ? (
        <ErrorState
          align="center"
          className="px-6 py-10"
          message={m.catalogue_finder_load_error()}
          onRetry={props.onRetry}
        />
      ) : (
        <div className="min-h-0 flex-1 px-3 pt-2 pb-4">
          <SkeletonRows variant="panel" />
        </div>
      )}
    </section>
  )
}
