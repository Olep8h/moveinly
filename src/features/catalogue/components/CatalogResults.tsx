import { m as animated } from 'motion/react'
import { m } from '#/paraglide/messages'
import { MOTION } from '#/lib/motion'
import { shouldAnimateRows } from '../rowAnimation'
import { usePlayedKey } from '../usePlayedKey'
import { CatalogRow } from './CatalogRow'
import { CatalogRows } from './CatalogRows'
import { CatalogueError } from './CatalogueError'
import { DeliveryNote } from './DeliveryNote'
import { NothingFound } from './NothingFound'
import { SkeletonRows } from './SkeletonRows'
import type { CatalogueCardView } from '../remote'
import type { CatalogPageState } from '../useCatalogPage'

/** The page's results: loading rows, a quiet error, nothing found, or the products as rows. */
export function CatalogResults({ page }: { page: CatalogPageState }) {
  const { results, view } = page
  const playedKey = usePlayedKey(results.shownKey, view === 'results')
  const renderRow = (
    card: CatalogueCardView,
    index: number,
    tabIndex: number,
  ) => (
    <CatalogRow
      card={card}
      index={index}
      tabIndex={tabIndex}
      animateIn={shouldAnimateRows({
        resultKey: results.shownKey,
        playedKey,
        pageIndex: results.pageOf(card),
      })}
      onOpen={(opened) => page.openProduct(opened.id)}
      onPutOnPlan={page.putOnPlan}
    />
  )
  const error = results.error !== null && (
    <CatalogueError reason={results.error} onRetry={results.retry} />
  )

  if (view === 'loading') return <SkeletonRows variant="page" />
  if (view === 'error') return error
  if (view !== 'results') return null
  return (
    <div className="flex flex-col gap-2">
      <p role="status" className="sr-only">
        {m.catalog_results({ count: results.cards.length })}
      </p>
      {error}
      {/* An earlier empty answer is not "nothing" for filters still on their way. */}
      {results.cards.length === 0 &&
        !results.hasMore &&
        (results.isRefreshing ? (
          <SkeletonRows variant="page" />
        ) : (
          <NothingFound
            hasFilters={page.changedFilters > 0}
            onClear={page.clearFilters}
            emptyText={m.catalogue_no_kind()}
            topicWithoutFilters="country"
          />
        ))}
      <animated.div
        key={results.shownKey}
        initial={{ opacity: 0.5 }}
        animate={{ opacity: results.isRefreshing ? 0.5 : 1 }}
        transition={{ duration: MOTION.base, ease: MOTION.move }}
      >
        <CatalogRows
          cards={results.cards}
          hasMore={results.hasMore}
          onMore={results.loadMore}
          renderRow={renderRow}
        />
      </animated.div>
      <DeliveryNote />
    </div>
  )
}
