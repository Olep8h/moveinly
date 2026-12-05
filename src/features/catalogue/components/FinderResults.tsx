import { useEffect, useMemo, useRef } from 'react'
import { m as animated } from 'motion/react'
import { VIRTUAL_FROM, finderEntries, rowCount } from '../finderEntries'
import { MOTION } from '#/lib/motion'
import { shouldAnimateRows } from '../rowAnimation'
import { afterNextPaint, markFirstCards } from '../timing'
import { usePlayedKey } from '../usePlayedKey'
import { useNearEnd } from '../useNearEnd'
import { useRovingFocus } from '../useRovingFocus'
import { CatalogueError } from './CatalogueError'
import { DeliveryNote } from './DeliveryNote'
import { NotFittingToggle } from './NotFittingToggle'
import { NothingFound } from './NothingFound'
import { ProductRow } from './ProductRow'
import { ResultsAnnouncer } from './ResultsAnnouncer'
import { ResultsList } from './ResultsList'
import { SignInInvite } from './SignInInvite'
import { SessionUnknown } from '#/features/account/components/SessionUnknown'
import { SkeletonRows } from './SkeletonRows'
import { VirtualResults } from './VirtualResults'
import type { CatalogueFinderState } from '../useCatalogueFinder'
import type { CatalogueCardView } from '../remote'

/** The panel's scrolled part: the invitation, the loading rows, a quiet error, or the products. */
export function FinderResults({
  finder,
  isInert,
}: {
  finder: CatalogueFinderState
  /** The product step is over it: its scroll and rows stay as they were. */
  isInert: boolean
}) {
  const { results, view } = finder
  const scrollRef = useRef<HTMLDivElement>(null)
  const entries = useMemo(
    () =>
      finderEntries(results.list, results.notFitting, results.showNotFitting),
    [results.list, results.notFitting, results.showNotFitting],
  )
  const ids = useMemo(
    () =>
      entries.flatMap((entry) => (entry.type === 'row' ? [entry.card.id] : [])),
    [entries],
  )
  const roving = useRovingFocus(ids)
  const playedKey = usePlayedKey(results.shownKey, view === 'results')
  const hasRows = view === 'results' && results.shownCount > 0
  useEffect(
    () => (hasRows ? afterNextPaint(markFirstCards) : undefined),
    [hasRows],
  )
  const onScroll = useNearEnd(scrollRef, {
    hasMore: results.hasMore && view === 'results',
    onMore: results.loadMore,
    size: ids.length,
  })

  const renderRow = (
    card: CatalogueCardView,
    index: number,
    isListItem = true,
  ) => (
    <ProductRow
      key={card.id}
      card={card}
      status={results.statusOf(card)}
      index={index}
      animateIn={shouldAnimateRows({
        resultKey: results.shownKey,
        playedKey,
        pageIndex: results.pageOf(card),
      })}
      isListItem={isListItem}
      tabIndex={roving.tabIndexOf(card.id)}
      onHover={finder.hover}
      onChoose={finder.choose}
      onOpen={finder.open}
    />
  )
  const toggle = (
    <NotFittingToggle
      isOn={results.showNotFitting}
      count={results.notFitting.length}
      onToggle={() => results.setShowNotFitting(!results.showNotFitting)}
    />
  )
  const error = results.error !== null && (
    <CatalogueError reason={results.error} onRetry={results.retry} />
  )

  return (
    <div
      ref={scrollRef}
      inert={isInert}
      onScroll={onScroll}
      data-wheel-scroll
      className="min-h-0 flex-1 overflow-y-auto px-3 pt-2 pb-4"
    >
      <ResultsAnnouncer
        list={view === 'results' ? results.list : null}
        mark={results.searchMark}
      />
      {view === 'signed-out' && <SignInInvite next={finder.here} />}
      {view === 'session-unknown' && <SessionUnknown className="px-2 py-4" />}
      {view === 'loading' && <SkeletonRows variant="panel" />}
      {view === 'error' && error}
      {view === 'results' && (
        <>
          {error}
          {/* An earlier empty answer is not "nothing" for filters still on their way. */}
          {results.shownCount === 0 &&
            !results.hasMore &&
            (results.isRefreshing ? (
              <SkeletonRows variant="panel" />
            ) : (
              <NothingFound
                hasFilters={finder.changedFilters > 0}
                onClear={finder.clearFilters}
              />
            ))}
          <animated.div
            key={results.shownKey}
            initial={{ opacity: 0.5 }}
            animate={{ opacity: results.isRefreshing ? 0.5 : 1 }}
            transition={{ duration: MOTION.base, ease: MOTION.move }}
            className="flex flex-col"
            {...roving.listProps}
          >
            {rowCount(entries) > VIRTUAL_FROM ? (
              <VirtualResults
                entries={entries}
                scrollRef={scrollRef}
                toggle={toggle}
                renderRow={renderRow}
              />
            ) : (
              <ResultsList
                list={results.list}
                notFitting={results.notFitting}
                showNotFitting={results.showNotFitting}
                toggle={toggle}
                renderRow={renderRow}
              />
            )}
          </animated.div>
          <DeliveryNote />
        </>
      )}
    </div>
  )
}
