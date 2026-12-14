import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { ReactNode } from 'react'

/** Marks a phone's sheet: the focus is put on its heading after "Add furniture" closes. */
export const PHONE_SHEET_ATTRIBUTE = 'data-phone-sheet'

/**
 * A phone's sheet over the plan (`ItemSheet`, `RoomSheet`): at the bottom, or at the right side
 * when the plan's area is wider than tall. Not modal: the plan above it stays in reach (a selected
 * piece is dragged there). It reports how much of the plan it covers (`onSize`, its height at the
 * bottom, its width at the side), so the view keeps the selection clear of it.
 */
export function PhoneSheet(props: {
  heading: string
  /** A line under the heading (the piece's size, the room's area). */
  detail?: ReactNode
  placement: 'bottom' | 'side'
  onSize: (size: number) => void
  onClose: () => void
  /** A button beside the heading ("Done" while a piece is being moved). */
  action?: ReactNode
  testId: string
  children: ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  const headingId = useId()
  const { onSize, placement } = props
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const report = () =>
      onSize(
        placement === 'bottom' ? element.offsetHeight : element.offsetWidth,
      )
    report()
    const observer = new ResizeObserver(report)
    observer.observe(element)
    return () => {
      observer.disconnect()
      onSize(0)
    }
  }, [onSize, placement])
  return (
    <section
      ref={ref}
      aria-labelledby={headingId}
      data-testid={props.testId}
      {...{ [PHONE_SHEET_ATTRIBUTE]: '' }}
      className={cn(
        'bg-card animate-in motion-enter fade-in-0 absolute z-20 flex flex-col overflow-y-auto shadow-lg motion-reduce:animate-none',
        placement === 'bottom'
          ? 'slide-in-from-bottom-4 inset-x-0 bottom-0 max-h-[60%] rounded-t-2xl border-t pb-[env(safe-area-inset-bottom)]'
          : 'slide-in-from-right-4 inset-y-0 right-0 w-80 max-w-[50%] border-l',
      )}
    >
      <div className="bg-card sticky top-0 z-10 flex items-start gap-2 px-4 pt-3 pb-2">
        <div className="min-w-0 flex-1">
          <h2
            id={headingId}
            tabIndex={-1}
            className="truncate text-base font-semibold outline-none"
          >
            {props.heading}
          </h2>
          {props.detail && (
            <p className="text-muted-foreground text-sm tabular-nums">
              {props.detail}
            </p>
          )}
        </div>
        {props.action}
        <Button
          variant="ghost"
          size="icon"
          className="-mt-1 -mr-2 shrink-0"
          aria-label={m.editor_phone_sheet_close()}
          title={m.editor_phone_sheet_close()}
          onClick={props.onClose}
        >
          <X />
        </Button>
      </div>
      <div className="flex flex-col gap-3 px-4 pb-4">{props.children}</div>
    </section>
  )
}

/** Puts the focus on the heading of the phone's sheet on screen, if there is one. */
export function focusPhoneSheet(): void {
  document
    .querySelector<HTMLElement>(`[${PHONE_SHEET_ATTRIBUTE}] h2`)
    ?.focus({ preventScroll: true })
}
