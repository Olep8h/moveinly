// How big the database gets once the import stores the product view's details (gallery,
// description, parameters, seats, mattress width; migration 0005) and the picture key (0006).
// Run before migrating production:
//   pnpm catalogue:size-estimate [--fixtures] [--current-mb=<n>] [--products=<n>]
// With `--fixtures` it reads src/server/catalogue/fixtures/*.xml, else every shop's FEED_* address.
// With DATABASE_URL set it only reads the database (sizes and counts, in a read-only transaction);
// without it, `--current-mb` is required and the storage overhead is taken as 2.
import { readFile } from 'node:fs/promises'
import { neon } from '@neondatabase/serverless'
import { catalogueRowOf, feedProductOf } from '#/server/catalogue/catalogueRow'
import { feedEntryReader } from '#/server/catalogue/feedEntries'
import { decodeFeed, withIdleTimeout } from '#/server/catalogue/feedStream'
import {
  SIZE_LIMIT_MB,
  addedRowBytes,
  expectedSizeMb,
} from '#/server/catalogue/sizeEstimate'
import { SHOPS } from '#/server/catalogue/shops'
import type { Shop } from '#/server/catalogue/shops'
import type { CatalogueRow } from '#/server/catalogue/store'
import { PRODUCTION_ORIGIN } from '#/lib/site'

const FEED_IDLE_MS = 120_000
const FEED_AGENT = `moveinly-catalogue/1.0 (+${PRODUCTION_ORIGIN})`
const MB = 1_048_576
/** The spec's count of products, for fixtures without a database to count them. */
const DEFAULT_PRODUCTS = 72_000

interface Tally {
  products: number
  addedBytes: number
  tables: SeatCounts
  sofas: SeatCounts
  cornerSofas: SeatCounts
  beds: { known: number; none: number }
}
type SeatCounts = { feed: number; size: number; none: number }

const seatCounts = (): SeatCounts => ({ feed: 0, size: 0, none: 0 })

function count(tally: Tally, row: CatalogueRow) {
  tally.products++
  tally.addedBytes += addedRowBytes(row)
  const seats = (counts: SeatCounts) => {
    if (row.seatsSource === 'feed') counts.feed++
    else if (row.seatsSource === 'size') counts.size++
    else counts.none++
  }
  if (row.kind === 'table' || row.kind === 'table_round') seats(tally.tables)
  if (row.kind === 'sofa' || row.kind === 'sofa_bed') seats(tally.sofas)
  if (row.kind === 'sofa_corner' || row.kind === 'sofa_u')
    seats(tally.cornerSofas)
  if (row.kind === 'bed' || row.kind === 'bed_single') {
    if (row.mattressWidth == null) tally.beds.none++
    else tally.beds.known++
  }
}

async function tallyShop(
  shop: Shop,
  chunks: AsyncIterable<string>,
): Promise<Tally> {
  const tally: Tally = {
    products: 0,
    addedBytes: 0,
    tables: seatCounts(),
    sofas: seatCounts(),
    cornerSofas: seatCounts(),
    beds: { known: 0, none: 0 },
  }
  const now = new Date()
  const seen = new Set<string>()
  const reader = feedEntryReader(shop.entryTag, (entry) => {
    const product = feedProductOf(shop, entry, now)
    if (!product || seen.has(product.shopProductId)) return
    seen.add(product.shopProductId)
    const result = catalogueRowOf(shop, product, null)
    if (result) count(tally, result.row)
  })
  for await (const chunk of chunks) reader.write(chunk)
  reader.close()
  return tally
}

async function* fixture(shop: Shop): AsyncIterable<string> {
  yield await readFile(`src/server/catalogue/fixtures/${shop.id}.xml`, 'utf8')
}

async function* feed(url: string): AsyncIterable<string> {
  const response = await fetch(url, { headers: { 'user-agent': FEED_AGENT } })
  if (!response.ok || !response.body)
    throw new Error(`the feed answered ${response.status}`)
  yield* withIdleTimeout(decodeFeed(response.body), FEED_IDLE_MS)
}

interface DatabaseFacts {
  databaseMb: number
  tableMb: number
  overhead: number
  /** Products per shop in the table (removed ones too: their rows stay). */
  products: Map<string, number>
}

/** Sizes and counts, read in a read-only transaction: nothing is written. */
async function readDatabase(url: string): Promise<DatabaseFacts> {
  const sql = neon(url)
  const [sizes, shops] = await sql.transaction(
    [
      sql`select pg_database_size(current_database())::bigint as database,
        pg_total_relation_size('catalogue_products')::bigint as total,
        (select coalesce(sum(pg_column_size(t.*)), 0) from catalogue_products t)::bigint as live`,
      sql`select shop, count(*)::int as products from catalogue_products group by shop`,
    ],
    { readOnly: true },
  )
  const row = sizes[0] as { database: string; total: string; live: string }
  const total = Number(row.total)
  const live = Number(row.live)
  return {
    databaseMb: Number(row.database) / MB,
    tableMb: total / MB,
    overhead: Math.max(1, live > 0 ? total / live : 1),
    products: new Map(
      (shops as Array<{ shop: string; products: number }>).map((shop) => [
        shop.shop,
        shop.products,
      ]),
    ),
  }
}

const option = (name: string): string | undefined =>
  process.argv
    .find((arg) => arg.startsWith(`--${name}=`))
    ?.slice(name.length + 3)

const seatsText = (counts: SeatCounts) =>
  `feed ${counts.feed} / size ${counts.size} / none ${counts.none}`
const mb = (bytes: number) => (bytes / MB).toFixed(2)

async function main() {
  const fixtures = process.argv.includes('--fixtures')
  const url = process.env.DATABASE_URL
  const database = url ? await readDatabase(url) : null
  const currentMb = database?.databaseMb ?? Number(option('current-mb'))
  if (!Number.isFinite(currentMb))
    throw new Error('DATABASE_URL is not set: pass --current-mb=<n>')
  const overhead = database?.overhead ?? 2

  let addedBytes = 0
  let sampleBytes = 0
  let sampleProducts = 0
  for (const shop of SHOPS) {
    const address = process.env[shop.feedEnv]
    if (!fixtures && !address) {
      console.log(`${shop.id}: skipped, ${shop.feedEnv} is not set`)
      continue
    }
    const tally = await tallyShop(
      shop,
      fixtures ? fixture(shop) : feed(address ?? ''),
    )
    const perProduct =
      tally.products > 0 ? tally.addedBytes / tally.products : 0
    console.log(
      `${shop.id}: ${tally.products} products, +${mb(tally.addedBytes)} MB ` +
        `(${Math.round(perProduct)} B a product); ` +
        `tables ${seatsText(tally.tables)}; sofas ${seatsText(tally.sofas)}; ` +
        `corner and U sofas ${seatsText(tally.cornerSofas)}; ` +
        `beds with a mattress width ${tally.beds.known} / none ${tally.beds.none}`,
    )
    sampleBytes += tally.addedBytes
    sampleProducts += tally.products
    // Fixtures are a sample: each shop's bytes a product times its products in the table.
    const inTable = database?.products.get(shop.id)
    if (!fixtures) addedBytes += tally.addedBytes
    else if (inTable !== undefined) addedBytes += perProduct * inTable
  }
  if (fixtures && !database) {
    const products = Number(option('products') ?? DEFAULT_PRODUCTS)
    addedBytes = (sampleBytes / Math.max(1, sampleProducts)) * products
    console.log(`products assumed: ${products}`)
  }

  const expected = expectedSizeMb({ currentMb, addedBytes, overhead })
  if (database)
    console.log(
      `database now: ${database.databaseMb.toFixed(1)} MB; catalogue_products ` +
        `${database.tableMb.toFixed(1)} MB for ${[...database.products.values()].reduce((a, b) => a + b, 0)} rows`,
    )
  else console.log(`database now (given): ${currentMb} MB`)
  console.log(
    `per product (sample of ${sampleProducts}): ` +
      `${Math.round(sampleBytes / Math.max(1, sampleProducts))} B; ` +
      `added: ${mb(addedBytes)} MB x overhead ${overhead.toFixed(2)}`,
  )
  console.log(`expected after the import: ${expected} MB`)
  if (database)
    console.log(
      `note: the first import rewrites every row; until vacuum reuses the space ` +
        `the table may hold up to ${database.tableMb.toFixed(1)} MB of old row versions more`,
    )
  console.log(
    expected <= SIZE_LIMIT_MB
      ? `under ${SIZE_LIMIT_MB} MB: may migrate`
      : `OVER ${SIZE_LIMIT_MB} MB: do not migrate`,
  )
}

await main()
