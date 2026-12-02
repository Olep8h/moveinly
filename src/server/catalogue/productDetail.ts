// One catalogue product for the product view (review 2026-11-30, 1.2): its card, gallery,
// description, parameters and tags, and the variants of its group (same market, not removed,
// by price) as cards. See docs/superpowers/specs/2026-11-30-catalogue-page-b-design.md.
import { and, asc, eq, isNull, sql } from 'drizzle-orm'
import { tasteMatch } from '#/domain'
import { catalogueProducts } from '#/db/schema'
import { galleryOf } from './productDetails'
import { productTagsOf } from './search'
import { hidesOldPrice } from './shops'
import { readStyleScale, styleRawOf, styleVectorOf } from './tasteSql'
import type { StyleScale } from './tasteSql'
import type { ProductTags, TasteProfile } from '#/domain'
import type { CatalogueProductRow } from '#/db/schema'
import type { ProjectsDb } from '#/server/projects/store'
import type { CatalogueCard } from './search'
import type { Currency, ShopId } from './types'

/** The variants listed at most, the product itself included. */
export const MAX_VARIANTS = 24

export interface CatalogueVariant extends CatalogueCard {
  /** The shop's own colour words ("šedá"), to tell variants apart. */
  colour: string | null
}

export interface CatalogueProductDetail extends CatalogueVariant {
  images: string[]
  description: string | null
  params: Array<[string, string]>
  tags: ProductTags
}

type Scored<T> = T & { score: number | null }

/** The columns a variant's card needs, and its tags for the taste score. */
const VARIANT_COLUMNS = {
  id: catalogueProducts.id,
  name: catalogueProducts.name,
  shop: catalogueProducts.shop,
  url: catalogueProducts.url,
  imageUrl: catalogueProducts.imageUrl,
  price: catalogueProducts.price,
  oldPrice: catalogueProducts.oldPrice,
  currency: catalogueProducts.currency,
  available: catalogueProducts.available,
  kind: catalogueProducts.kind,
  width: catalogueProducts.width,
  depth: catalogueProducts.depth,
  height: catalogueProducts.height,
  seats: catalogueProducts.seats,
  seatsSource: catalogueProducts.seatsSource,
  mattressWidth: catalogueProducts.mattressWidth,
  colour: catalogueProducts.colour,
  style: catalogueProducts.style,
  secondStyle: catalogueProducts.secondStyle,
  palette: catalogueProducts.palette,
  tagMaterials: catalogueProducts.tagMaterials,
  groupId: catalogueProducts.groupId,
  market: catalogueProducts.market,
}

type VariantRow = Pick<CatalogueProductRow, keyof typeof VARIANT_COLUMNS> & {
  /** The picture's scored raw numbers for its kind (B6), null without; read only with statistics. */
  styleRaw: unknown
}

/** The columns of a variant, with its picture's style scores when there are statistics. */
const variantColumns = (scale: StyleScale | null) => ({
  ...VARIANT_COLUMNS,
  styleRaw: sql<unknown>`${styleRawOf(sql`"catalogue_products"`, scale)}`,
})

const byPriceThenId = (a: VariantRow, b: VariantRow) =>
  a.price - b.price || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

function tagsOf(row: VariantRow, scale: StyleScale | null): ProductTags {
  return productTagsOf({
    style: row.style,
    secondStyle: row.secondStyle,
    palette: row.palette,
    materials: row.tagMaterials,
    styleVector: styleVectorOf(row.styleRaw, scale),
  })
}

function variantOf(
  row: VariantRow,
  variantCount: number,
  profile: TasteProfile | null,
  scale: StyleScale | null,
): Scored<CatalogueVariant> {
  // The import writes only known shops and currencies (`shops.ts`).
  const shop = row.shop as ShopId
  const tags = tagsOf(row, scale)
  const oldPrice =
    !hidesOldPrice(shop) && row.oldPrice !== null && row.oldPrice > row.price
      ? row.oldPrice
      : null
  return {
    id: row.id,
    name: row.name,
    shop,
    url: row.url,
    imageUrl: row.imageUrl,
    price: row.price,
    oldPrice,
    currency: row.currency as Currency,
    available: row.available,
    kind: row.kind,
    width: row.width,
    depth: row.depth,
    height: row.height,
    unknownSides: [],
    tier: null,
    variantCount,
    seats: row.seats,
    seatsSource:
      row.seatsSource === 'feed' || row.seatsSource === 'size'
        ? row.seatsSource
        : null,
    mattressWidth: row.mattressWidth,
    palette: tags.palette,
    materials: tags.materials,
    colour: row.colour,
    score: profile === null ? null : tasteMatch(profile, tags, scale?.k ?? 0),
  }
}

/** The variants of a product's group in its market, by price, the product always among them. */
async function variantRowsOf(
  db: ProjectsDb,
  product: VariantRow,
  scale: StyleScale | null,
): Promise<VariantRow[]> {
  if (product.groupId === null) return [product]
  const group = await db
    .select(variantColumns(scale))
    .from(catalogueProducts)
    .where(
      and(
        eq(catalogueProducts.groupId, product.groupId),
        eq(catalogueProducts.market, product.market),
        isNull(catalogueProducts.removedAt),
      ),
    )
    .orderBy(asc(catalogueProducts.price), asc(catalogueProducts.id))
    .limit(MAX_VARIANTS)
  if (group.some((row) => row.id === product.id)) return group
  return [...group.slice(0, MAX_VARIANTS - 1), product].sort(byPriceThenId)
}

/** A product that is in the catalogue now, with the variants of its group; null otherwise. */
export async function getProductDetail(
  db: ProjectsDb,
  id: string,
  profile: TasteProfile | null,
): Promise<{
  product: Scored<CatalogueProductDetail>
  variants: Array<Scored<CatalogueVariant>>
} | null> {
  // The style part needs the model's statistics, as in the search: read only with a profile.
  // Null before migration 0006 too (`readStyleScale`): the view then scores with a neutral style.
  const scale = profile === null ? null : await readStyleScale(db)
  const row = (
    await db
      .select({
        ...variantColumns(scale),
        images: catalogueProducts.images,
        description: catalogueProducts.description,
        params: catalogueProducts.params,
      })
      .from(catalogueProducts)
      .where(
        and(eq(catalogueProducts.id, id), isNull(catalogueProducts.removedAt)),
      )
      .limit(1)
  ).at(0)
  if (row === undefined) return null
  const rows = await variantRowsOf(db, row, scale)
  const variants = rows.map((variant) =>
    variantOf(variant, rows.length, profile, scale),
  )
  return {
    product: {
      ...variantOf(row, rows.length, profile, scale),
      // Rows written before the import filled `images` (migration 0005) have none.
      images: row.images.length > 0 ? row.images : galleryOf(row.imageUrl, []),
      description: row.description,
      params: row.params,
      tags: tagsOf(row, scale),
    },
    variants,
  }
}
