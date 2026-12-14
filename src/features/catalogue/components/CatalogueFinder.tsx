import { useId } from 'react'
// Motion's `m` (the strict, lazy one), named apart from the messages' `m`.
import { m as animated } from 'motion/react'
import { SlidersHorizontal } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { AppMotion } from '#/components/motion/AppMotion'
import { MOTION } from '#/lib/motion'
import { useCatalogueFinder } from '../useCatalogueFinder'
import { ActiveFilterChips } from './ActiveFilterChips'
import { FilterMenu } from './FilterMenu'
import { FinderHeader } from './FinderHeader'
import { FinderProductStep } from './FinderProductStep'
import { FinderResults } from './FinderResults'
import { PlaceSummary } from './PlaceSummary'
import { QuizNote } from './QuizNote'
import { SortNote } from './SortNote'
import { SortTabs } from './SortTabs'
import type { KeyboardEvent } from 'react'
import type { ChoiceFlightPlan } from '../choiceFlight'

/**
 * "Find in catalogue" for one stand-in (mockup B): the place's room on top, the sort and the
 * filters, then the products grouped by how they fit. It slides in over the right of the plan,
 * which stays usable; Escape closes it. Loaded on first use, with Motion and the virtual list.
 */
export function CatalogueFinder(props: {
  itemId: string
  /** Its frame stands there already (`FinderFrame`): it takes its place without coming in. */
  isInPlace: boolean
  onClose: () => void
  /** A product was chosen: the panel is to close; the flight is null under reduced motion. */
  onChosen: (flight: ChoiceFlightPlan | null) => void
}) {
  const finder = useCatalogueFinder(props.itemId, props.onChosen)
  const titleId = useId()
  const filtersId = useId()
  if (!finder.item) return null
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return
    // Handled here: the editor's own Escape (which clears the selection) must not run too. React
    // listens on the document, as the editor does, so stopping the event is not enough.
    event.preventDefault()
    event.stopPropagation()
    // The product step first: back to the list, the panel stays.
    if (finder.openedId !== null) finder.closeView()
    else props.onClose()
  }
  return (
    <AppMotion>
      <animated.section
        ref={finder.panelRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        initial={props.isInPlace ? false : { x: 24, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: MOTION.base, ease: MOTION.enter }}
        className="bg-card absolute inset-y-0 right-0 z-30 flex w-[min(28rem,100%)] flex-col border-l shadow-lg outline-none"
      >
        <div className="flex flex-col gap-3 border-b px-5 py-4">
          <FinderHeader
            titleId={titleId}
            item={finder.item}
            market={finder.isSignedIn ? finder.market : null}
            here={finder.here}
            onClose={props.onClose}
          />
          <PlaceSummary limits={finder.results.limits} />
          {finder.isSignedIn && (
            <>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <SortTabs
                    oneRow
                    sort={finder.sort}
                    hasProfile={finder.hasProfile}
                    onSort={finder.setSort}
                  />
                  <SortNote sort={finder.sort} />
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  aria-expanded={finder.isFilterMenuOpen}
                  aria-controls={filtersId}
                  onClick={finder.toggleFilterMenu}
                >
                  <SlidersHorizontal />
                  {finder.changedFilters > 0
                    ? m.catalogue_filters_count({
                        count: finder.changedFilters,
                      })
                    : m.catalogue_filters()}
                </Button>
              </div>
              {finder.isFilterMenuOpen && (
                <FilterMenu
                  id={filtersId}
                  choice={finder.choice}
                  kind={finder.filterKind}
                  currency={finder.currency}
                  onChange={finder.changeChoice}
                />
              )}
              <ActiveFilterChips
                chips={finder.chips}
                onRemove={finder.removeFilter}
              />
              {finder.offersQuiz && <QuizNote next={finder.here} />}
            </>
          )}
        </div>
        <div className="relative flex min-h-0 flex-1 flex-col">
          <FinderResults finder={finder} isInert={finder.openedId !== null} />
          {finder.openedId !== null && finder.ownerId !== null && (
            <FinderProductStep
              finder={finder}
              ownerId={finder.ownerId}
              productId={finder.openedId}
            />
          )}
        </div>
      </animated.section>
    </AppMotion>
  )
}
