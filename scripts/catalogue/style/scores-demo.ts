// A local demonstration of the style scores (B6, step 3), for the owner: a random sample of CZ
// sofas on offer is copied from the catalogue (read only) into an in-memory PGlite, scored with the
// real CLIP embedder (downloads as polite as the nightly job), and the search's "By taste" order
// is compared for one account's stored taste profile, before (no statistics: the style part
// neutral) and after. Nothing is written to the catalogue's database.
// Run: pnpm tsx --env-file=.env.production.local scripts/catalogue/style/scores-demo.ts <account e-mail> [count]
// Writes the result to .cache/b6/scores-demo.json (git-ignored): it holds the account's profile.
import { mkdir, writeFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import {
  NEUTRAL_STYLE,
  STYLE_IDS,
  TASTE_WEIGHTS,
  leadingStyles,
  tasteMatch,
} from '#/domain'
import { catalogueProducts } from '#/db/schema'
import { pictureKey } from '#/server/catalogue/pictureKey'
import { searchProducts, searchQuerySchema } from '#/server/catalogue/search'
import { STYLE_MODEL } from '#/server/catalogue/styleModel'
import { runStyleScores } from '#/server/catalogue/styleScores'
import { readStyleScale } from '#/server/catalogue/tasteSql'
import { realScoring } from './scoring'
import type { TasteProfile } from '#/domain'
import type { SearchResult } from '#/server/catalogue/search'

const [email, countText = '260'] = process.argv.slice(2)
if (!email) throw new Error('usage: scores-demo.ts <account e-mail> [count]')
const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is not set')
const log = (line: string) => {
  console.log(`${new Date().toISOString().slice(11, 19)} ${line}`)
}

// Read only: one read-only transaction; nothing is written there.
const remote = neon(url)
const [users, products] = (await remote.transaction(
  [
    remote`select id from neon_auth."user" where lower(email) = lower(${email})`,
    remote`select * from catalogue_products
      where market = 'cz' and kind in ('sofa', 'sofa_bed') and available
        and removed_at is null and image_url is not null
      order by md5(id || '20261201') limit ${Number(countText)}`,
  ],
  { readOnly: true },
)) as [Array<{ id: string }>, Array<Record<string, unknown>>]
const ownerId = users.at(0)?.id
if (ownerId === undefined) throw new Error('no such account')
const [taste] = (await remote.transaction(
  [remote`select profile from taste_profiles where owner_id = ${ownerId}`],
  { readOnly: true },
)) as [Array<{ profile: TasteProfile }>]
const profile = taste.at(0)?.profile
if (profile === undefined) throw new Error('the account has no taste profile')
log(
  `${products.length} sofas sampled; profile leans to ${leadingStyles(profile).join(', ')}`,
)

const camel = (name: string) =>
  name.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase())
const DATES = new Set(['firstSeenAt', 'lastSeenAt', 'updatedAt', 'removedAt'])
const local = drizzle(new PGlite())
await migrate(local, { migrationsFolder: './drizzle' })
await local.insert(catalogueProducts).values(
  products.map((row) => {
    const values = Object.fromEntries(
      Object.entries(row).map(([key, value]) => {
        const name = camel(key)
        return [
          name,
          DATES.has(name) && value !== null ? new Date(String(value)) : value,
        ]
      }),
    ) as typeof catalogueProducts.$inferInsert
    return {
      ...values,
      pictureKey: values.imageUrl ? pictureKey(values.imageUrl) : null,
    }
  }),
)

const query = {
  ...searchQuerySchema.parse({
    kinds: ['sofa', 'sofa_bed'],
    sort: 'taste',
    limit: 48,
  }),
  market: 'cz' as const,
}
const search = async () => {
  const results: SearchResult[] = []
  let cursor: string | undefined
  for (;;) {
    const page = await searchProducts(local, { ...query, cursor }, profile)
    results.push(...page.results)
    if (page.nextCursor === null) return results
    cursor = page.nextCursor
  }
}

const before = await search()
log(`before: ${before.length} results`)
const real = await realScoring()
const started = Date.now()
let run
try {
  run = await runStyleScores(local, {
    ...real,
    model: STYLE_MODEL,
    now: () => new Date(),
    budgetMs: 60 * 60 * 1000,
    seed: 20261201,
    log,
  })
} finally {
  await real.close()
}
log(
  `scored in ${Math.round((Date.now() - started) / 1000)} s: ${JSON.stringify(run)}`,
)
const scale = await readStyleScale(local)
const after = await search()

const leading = (vector: number[] | null) => {
  if (vector === null) return null
  const best = vector.indexOf(Math.max(...vector))
  return STYLE_IDS[best]
}
// A group shows one variant, the first by the sort: across the two orders it may be another one.
const groups = new Map(
  (
    await local
      .select({ id: catalogueProducts.id, groupId: catalogueProducts.groupId })
      .from(catalogueProducts)
  ).map((each) => [each.id, each.groupId ?? each.id]),
)
const rankIn = (list: SearchResult[], id: string) =>
  list.findIndex((each) => groups.get(each.id) === groups.get(id)) + 1
const row = (result: SearchResult, rank: number, other: SearchResult[]) => {
  // The same product without its style part: the neutral 0.5 under today's weights.
  const plain = tasteMatch(profile, { ...result.tags, styleVector: null })
  const neutralPart = TASTE_WEIGHTS.style * NEUTRAL_STYLE
  return {
    rank,
    otherRank: rankIn(other, result.id),
    id: result.id,
    name: result.name,
    price: result.price / 100,
    palette: result.tags.palette,
    materials: result.tags.materials,
    leadingStyle: leading(result.tags.styleVector),
    styleLength:
      result.tags.styleVector === null
        ? null
        : Math.hypot(...result.tags.styleVector),
    stylePart:
      result.score === null
        ? null
        : (result.score - (plain - neutralPart)) / TASTE_WEIGHTS.style,
    score: result.score,
    // Step 1's score (style weight 0, palette and materials 0.5 each) of the same product.
    stepOneScore: (plain - neutralPart) / (1 - TASTE_WEIGHTS.style),
  }
}
await mkdir('.cache/b6', { recursive: true })
await writeFile(
  '.cache/b6/scores-demo.json',
  `${JSON.stringify(
    {
      model: STYLE_MODEL,
      sampled: products.length,
      run,
      scale,
      leadingStyles: leadingStyles(profile),
      profileStyles: profile.styles,
      profilePalettes: profile.palettes,
      profileMaterials: profile.materials,
      results: before.length,
      before: before
        .slice(0, 10)
        .map((each, index) => row(each, index + 1, after)),
      after: after
        .slice(0, 10)
        .map((each, index) => row(each, index + 1, before)),
      scoredInResults: after.filter((each) => each.tags.styleVector !== null)
        .length,
    },
    null,
    1,
  )}\n`,
)
log('written .cache/b6/scores-demo.json')
