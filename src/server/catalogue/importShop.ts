// One shop's nightly import: its feed, read as it arrives, becomes catalogue rows written in
// batches; products missing a size are queued for their page; at the end the run is logged and,
// if the feed was read whole, what it no longer lists is marked removed.
import { feedEntryReader } from './feedEntries'
import { productFromGoogle } from './googleFeed'
import { productFromHeureka } from './heurekaFeed'
import { bedKindBySize, kindOf } from './kinds'
import { withinBounds } from './sizeBounds'
import { mergeSizes, missingSides } from './productSizes'
import { materialsOf, paletteOf } from './productTags'
import { finishRun, pageSizesOf, queuePageSizes, upsertProducts } from './store'
import type { Shop } from './shops'
import type { CatalogueRow, ImportCounts } from './store'
import type { FeedEntry, FeedProduct } from './types'

const BATCH = 500
const MAX_NAME = 200

/** The palette and materials a product gets from its feed's words. */
function tagsOf(
  product: FeedProduct,
  kind: string,
): Pick<CatalogueRow, 'palette' | 'tagMaterials' | 'tagSource'> {
  const palette = paletteOf(product.colour)
  const tagMaterials = materialsOf(product.materials, product.colour, kind)
  return {
    palette,
    tagMaterials,
    tagSource: palette !== null || tagMaterials.length > 0 ? 'rules' : null,
  }
}

export async function importShop(
  db: Parameters<typeof upsertProducts>[0],
  shop: Shop,
  chunks: AsyncIterable<string>,
  now: () => Date,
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
  const read = (entry: FeedEntry) =>
    shop.format === 'google'
      ? productFromGoogle(entry, startedAt)
      : productFromHeureka(entry, shop.currency, startedAt, {
          bareUnit: shop.bareUnit,
        })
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
    const kinds = batch.map((product) =>
      kindOf(shop.id, product.category, product.name),
    )
    const ids = batch.map((product) => `${shop.id}:${product.shopProductId}`)
    const pageShop = shop.pagesOf ?? shop.id
    const pageIds = batch.map(
      (product) => `${pageShop}:${product.shopProductId}`,
    )
    const pages = await pageSizesOf(db, pageIds)
    const rows: CatalogueRow[] = []
    const missing: string[] = []
    batch.forEach((product, index) => {
      const named = kinds[index]
      if (named === null) {
        counts.unmapped++
        return
      }
      const id = ids[index]
      // A side out of the kind's sane bounds is taken as not stated (owner, 2026-11-30).
      const bounded = withinBounds(
        named,
        mergeSizes(named, product, pages.get(pageIds[index]) ?? null),
      )
      const sizes = bounded.sizes
      if (bounded.outOfBounds) outOfBounds++
      // A bed whose name does not say who it is for: its width does (review of 2026-11-30).
      const kind = bedKindBySize(named, product.name, sizes)
      if (sizes.width === null && sizes.depth === null && sizes.height === null)
        counts.withoutSize++
      if (shop.pageSizes && missingSides(kind, sizes).length > 0)
        missing.push(id)
      rows.push({
        id,
        shop: shop.id,
        market: shop.market,
        groupId:
          product.groupId === null ? null : `${shop.id}:${product.groupId}`,
        name: product.name.slice(0, MAX_NAME),
        url: product.url,
        imageUrl: product.imageUrl,
        price: product.price,
        oldPrice: product.oldPrice,
        currency: product.currency,
        available: product.orderable,
        deliveryDays: product.deliveryDays,
        kind,
        shopCategory: product.category,
        width: sizes.width,
        depth: sizes.depth,
        height: sizes.height,
        sizeSources: sizes.sources,
        colour: product.colour,
        materials: product.materials,
        ...tagsOf(product, kind),
      })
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
  })
  return { counts, removed, suspicious, outOfBounds }
}
