// One shop's nightly import: its feed, read as it arrives, becomes catalogue rows written in
// batches; products missing a size are queued for their page; at the end the run is logged and,
// if the feed was read whole, what it no longer lists is marked removed.
import { catalogueRowOf, feedProductOf } from './catalogueRow'
import { feedEntryReader } from './feedEntries'
import { missingSides } from './productSizes'
import { finishRun, pageSizesOf, queuePageSizes, upsertProducts } from './store'
import type { Shop } from './shops'
import type { CatalogueRow, ImportCounts } from './store'
import type { FeedEntry, FeedProduct } from './types'

const BATCH = 500

export async function importShop(
  db: Parameters<typeof upsertProducts>[0],
  shop: Shop,
  chunks: AsyncIterable<string>,
  now: () => Date,
  /** `acceptShrink`: the owner accepted that this shop shrank (`finishRun`). */
  options: { acceptShrink?: boolean } = {},
): Promise<{
  counts: ImportCounts
  removed: number
  suspicious: boolean
  /** Products with a side out of their kind's bounds, taken as not stated (reported, not logged in the table yet). */
  outOfBounds: number
}> {
  const startedAt = now()
  let outOfBounds = 0
  const counts: ImportCounts = {
    seen: 0,
    created: 0,
    changed: 0,
    unmapped: 0,
    withoutSize: 0,
    unreadable: 0,
  }
  /** Products already read in this run: a feed that lists one twice gives it once. */
  const seenIds = new Set<string>()
  let waiting: FeedProduct[] = []
  const read = (entry: FeedEntry) => feedProductOf(shop, entry, startedAt)
  const reader = feedEntryReader(shop.entryTag, (entry) => {
    const product = read(entry)
    if (!product) {
      counts.unreadable++
      return
    }
    const id = `${shop.id}:${product.shopProductId}`
    if (seenIds.has(id)) return
    seenIds.add(id)
    waiting.push(product)
  })

  const flush = async () => {
    const batch = waiting
    waiting = []
    const pageShop = shop.pagesOf ?? shop.id
    const pageIds = batch.map(
      (product) => `${pageShop}:${product.shopProductId}`,
    )
    const pages = await pageSizesOf(db, pageIds)
    const rows: CatalogueRow[] = []
    const missing: string[] = []
    batch.forEach((product, index) => {
      const result = catalogueRowOf(
        shop,
        product,
        pages.get(pageIds[index]) ?? null,
      )
      if (result === null) {
        counts.unmapped++
        return
      }
      const { row } = result
      if (result.outOfBounds) outOfBounds++
      if (row.width === null && row.depth === null && row.height === null)
        counts.withoutSize++
      const sizes = {
        width: row.width ?? null,
        depth: row.depth ?? null,
        height: row.height ?? null,
        sources: {},
      }
      if (shop.pageSizes && missingSides(row.kind, sizes).length > 0)
        missing.push(row.id)
      rows.push(row)
    })
    counts.seen += rows.length
    const written = await upsertProducts(db, rows, startedAt)
    counts.created += written.created
    counts.changed += written.changed
    await queuePageSizes(db, missing, startedAt)
  }

  try {
    for await (const chunk of chunks) {
      reader.write(chunk)
      if (waiting.length >= BATCH) await flush()
    }
    reader.close()
    await flush()
  } catch (error) {
    // What was read before the feed broke off is kept.
    try {
      await flush()
    } catch {
      // The error that stopped the import is the one to tell.
    }
    try {
      await finishRun(db, {
        shop: shop.id,
        startedAt,
        finishedAt: now(),
        complete: false,
        counts,
        error: error instanceof Error ? error.message : String(error),
      })
    } catch {
      // The error that stopped the import is the one to tell.
    }
    throw error
  }
  const { removed, suspicious } = await finishRun(db, {
    shop: shop.id,
    startedAt,
    finishedAt: now(),
    complete: true,
    counts,
    acceptShrink: options.acceptShrink,
  })
  return { counts, removed, suspicious, outOfBounds }
}
