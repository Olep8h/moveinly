import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'
import { ErrorState } from '#/components/states/ErrorState'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import type { KeyboardEvent } from 'react'

/**
 * "Find in catalogue" when its panel's own code could not be loaded (offline): the panel's frame
 * with one sentence and "Try again". Escape closes it, as it closes the panel. Not part of the
 * panel's chunk, so it can be shown when that chunk is what failed.
 */
export function FinderLoadError(props: {
  onRetry: () => void
  onClose: () => void
}) {
  const titleId = useId()
  const ref = useRef<HTMLElement>(null)
  useEffect(() => ref.current?.focus({ preventScroll: true }), [])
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
      className="bg-card absolute inset-y-0 right-0 z-30 flex w-[min(28rem,100%)] flex-col border-l shadow-lg outline-none"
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
      <ErrorState
        align="center"
        className="px-6 py-10"
        message={m.catalogue_finder_load_error()}
        onRetry={props.onRetry}
      />
    </section>
  )
}
