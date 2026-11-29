// Draws the two samples of the style measurement from the catalogue (read only) and writes them to
// data/b6/: 200 products for the owner to label, 2000 others for the per-style statistics.
// Run: pnpm catalogue:style-sample (with DATABASE_URL).
import { mkdir, writeFile } from 'node:fs/promises'
import { neon } from '@neondatabase/serverless'
import {
  drawRandom,
  drawSample,
  pictureKey,
} from '#/server/catalogue/style/sample'
import { kindOf } from '#/server/catalogue/kinds'
import type { Candidate } from '#/server/catalogue/style/sample'
import type { ShopId } from '#/server/catalogue/types'

const SEED = 20261127
const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is not set')
const sql = neon(url)

const rows = (await sql`
  select id, group_id, shop, kind, shop_category, name, image_url, colour, materials, palette
  from catalogue_products
  where available and removed_at is null and image_url is not null
  order by id
`) as Array<{
  id: string
  group_id: string | null
  shop: string
  kind: string
  shop_category: string
  name: string
  image_url: string
  colour: string | null
  materials: string[]
  palette: string | null
}>
// The kind by today's rules: a product whose stored kind the rules no longer give is left out
// (the nightly import corrects the table).
const current = rows.filter(
  (row) => kindOf(row.shop as ShopId, row.shop_category, row.name) === row.kind,
)
const candidates: Candidate[] = current.map((row) => ({
  id: row.id,
  groupId: row.group_id,
  shop: row.shop,
  kind: row.kind,
  name: row.name,
  imageUrl: row.image_url,
  colour: row.colour,
  materials: row.materials,
  palette: row.palette,
}))

const labelled = drawSample(candidates, 200, SEED)
const takenGroups = new Set(labelled.map((item) => item.groupId ?? item.id))
const takenPictures = new Set(labelled.map((item) => pictureKey(item.imageUrl)))
const stats = drawRandom(
  candidates.filter(
    (item) =>
      !takenGroups.has(item.groupId ?? item.id) &&
      !takenPictures.has(pictureKey(item.imageUrl)),
  ),
  2000,
  SEED + 1,
)
await mkdir('data/b6', { recursive: true })
await writeFile('data/b6/sample.json', `${JSON.stringify(labelled, null, 1)}\n`)
await writeFile(
  'data/b6/stats-sample.json',
  `${JSON.stringify(stats, null, 1)}\n`,
)
console.log(
  `${candidates.length} candidates; sample ${labelled.length}, statistics ${stats.length}`,
)
