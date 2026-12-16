import { Popover as PopoverPrimitive } from 'radix-ui'
import { Button } from '#/components/ui/button'
import { Popover, PopoverContent } from '#/components/ui/popover'
import { m } from '#/paraglide/messages'
import { useTour } from './useTour'

/** The first-run tour of the editor: one small card at a time, beside the thing it is about. */
export function EditorTour() {
  const tour = useTour()
  if (!tour) return null
  return (
    <Popover
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) tour.close()
      }}
    >
      <PopoverPrimitive.Anchor virtualRef={tour.anchorRef} />
      <PopoverContent
        // A new card for each step: it is placed, and read out, from the start.
        key={tour.step.id}
        side={tour.step.side}
        align="start"
        sideOffset={10}
        collisionPadding={12}
        aria-labelledby="editor-tour-title"
        aria-describedby="editor-tour-text"
        data-testid="editor-tour"
        className="w-80"
        onCloseAutoFocus={tour.onCloseAutoFocus}
      >
        <p className="text-muted-foreground text-xs tabular-nums">
          {m.tour_count({ number: tour.number, total: tour.total })}
        </p>
        <h2 id="editor-tour-title" className="mt-1 font-semibold">
          {tour.step.title()}
        </h2>
        <p
          id="editor-tour-text"
          className="text-muted-foreground mt-1 text-sm text-pretty"
        >
          {tour.step.text()}
        </p>
        {/* "Next" first in the reading order, so it has the focus: Enter walks the tour. */}
        <div className="mt-4 flex flex-row-reverse items-center gap-1.5">
          <Button size="sm" onClick={tour.next}>
            {tour.isLast ? m.tour_done() : m.tour_next()}
          </Button>
          {tour.back && (
            <Button size="sm" variant="ghost" onClick={tour.back}>
              {m.tour_back()}
            </Button>
          )}
          {!tour.isLast && (
            <Button
              size="sm"
              variant="ghost"
              className="mr-auto -ml-2.5"
              onClick={tour.close}
            >
              {m.tour_skip()}
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
