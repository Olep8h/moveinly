// One catalogue product for the product view (`GET /api/catalogue/product`), with the variants
// of its group. The whole answer is checked at the boundary: anything that does not parse is
// "unavailable"; a product no longer in the catalogue is `not-found`, which asking again will
// not change.
import { z } from 'zod'
import { MATERIAL_IDS, PALETTE_IDS, STYLE_IDS } from '#/domain'
import { CatalogueUnavailable, REASONS, cardSchema } from './remote'

const text = z.string().max(200)

const variantSchema = cardSchema.extend({ colour: z.string().nullable() })

const productSchema = variantSchema.extend({
  images: z.array(z.string().startsWith('https://')).max(8),
  description: z.string().max(2000).nullable(),
  params: z.array(z.tuple([text, text])).max(40),
  tags: z.object({
    style: z.enum(STYLE_IDS).nullable(),
    secondStyle: z.enum(STYLE_IDS).nullable(),
    palette: z.enum(PALETTE_IDS).nullable(),
    materials: z.array(z.enum(MATERIAL_IDS)),
  }),
  /** What lifted the taste score ("Matches your style · …"); null when it does not match. */
  styleMatch: z
    .object({
      palette: z.enum(PALETTE_IDS).nullable(),
      materials: z.array(z.enum(MATERIAL_IDS)),
    })
    .nullable(),
})

const answerSchema = z.object({
  status: z.literal('ok'),
  product: productSchema,
  variants: z.array(variantSchema).min(1).max(24),
})

export type VariantView = z.output<typeof variantSchema>
export type ProductDetailView = z.output<typeof productSchema>
export interface CatalogueProductView {
  product: ProductDetailView
  variants: VariantView[]
}

/** The product `id` for `ownerId`, with the variants of its group. */
export async function fetchCatalogueProduct(
  ownerId: string,
  id: string,
  signal?: AbortSignal,
): Promise<CatalogueProductView> {
  let response: Response
  try {
    response = await fetch(
      `/api/catalogue/product?id=${encodeURIComponent(id)}`,
      {
        credentials: 'same-origin',
        headers: { 'x-owner-id': ownerId },
        signal,
      },
    )
  } catch (error) {
    if (signal?.aborted) throw error
    throw new CatalogueUnavailable('unavailable')
  }
  if (response.status === 404) throw new CatalogueUnavailable('not-found')
  if (!response.ok)
    throw new CatalogueUnavailable(REASONS[response.status] ?? 'unavailable')
  const parsed = answerSchema.safeParse(await response.json().catch(() => null))
  if (!parsed.success) throw new CatalogueUnavailable('unavailable')
  return { product: parsed.data.product, variants: parsed.data.variants }
}
