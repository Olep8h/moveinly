import { m as animated } from 'motion/react'
import { m } from '#/paraglide/messages'
import { MOTION } from '../motion'
import { shouldAnimateRows } from '../rowAnimation'
import { usePlayedKey } from '../usePlayedKey'
import { CatalogGrid } from './CatalogGrid'
import { CatalogueError } from './CatalogueError'
import { DeliveryNote } from './DeliveryNote'
import { NothingFound } from './NothingFound'
import { ProductCard } from './ProductCard'
import { SkeletonCards } from './SkeletonCards'
import type { CatalogueCardView } from '../remote'
import type { CatalogPageState } from '../useCatalogPage'

/** Cards after this many come in together, not one by one. */
const STAGGERED = 12

/** The page's results: loading cards, a quiet error, nothing found, or the grid. */
export function CatalogResults({ page }: { page: CatalogPageState }) {
  const { results, view } = page
  const playedKey = usePlayedKey(results.shownKey, view === 'results')
  const renderCard = (card: CatalogueCardView, index: number) => {
    const animateIn = shouldAnimateRows({
      resultKey: results.shownKey,
      playedKey,
      pageIndex: results.pageOf(card),
    })
    return (
      <animated.div
        className="h-full"
        initial={animateIn ? { opacity: 0, y: 8 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: MOTION.fast,
          ease: MOTION.enter,
          delay: animateIn ? Math.min(index, STAGGERED) * 0.03 : 0,
        }}
      >
        <ProductCard card={card} index={index} onPutOnPlan={page.putOnPlan} />
      </animated.div>
    )
  }
  const error = results.error !== null && (
    <CatalogueError reason={results.error} onRetry={results.retry} />
  )

  if (view === 'loading') return <SkeletonCards />
  if (view === 'error') return error
  if (view !== 'results') return null
  return (
    <div className="flex flex-col gap-2">
      <p role="status" className="sr-only">
        {m.catalog_results({ count: results.cards.length })}
      </p>
      {error}
      {results.cards.length === 0 && !results.hasMore && (
        <NothingFound
          hasFilters={page.changedFilters > 0}
          onClear={page.clearFilters}
          emptyText={m.catalogue_no_kind()}
        />
      )}
      <animated.div
        key={results.shownKey}
        initial={{ opacity: 0.5 }}
        animate={{ opacity: results.isRefreshing ? 0.5 : 1 }}
        transition={{ duration: MOTION.base, ease: MOTION.move }}
      >
        <CatalogGrid
          cards={results.cards}
          hasMore={results.hasMore}
          onMore={results.loadMore}
          renderCard={renderCard}
        />
      </animated.div>
      <DeliveryNote />
    </div>
  )
}
