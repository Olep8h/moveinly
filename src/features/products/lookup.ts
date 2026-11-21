// Asking the app's server to read a shop's page (the browser cannot: other sites do not let
// a page of ours read theirs).
import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import { z } from 'zod'
import { lookUpProduct } from '#/server/products/fetch'
import { lookupLimiter, mayLookUp } from '#/server/products/guard'
import type { ProductLookup } from '#/server/products/fetch'

export type LookupAnswer =
  | ProductLookup
  /** Too many links in a short time from this visitor. */
  | { status: 'slow-down' }

export const lookUpProductFn = createServerFn({ method: 'POST' })
  .validator(
    z.strictObject({
      url: z.string().max(2000),
      locale: z.enum(['en', 'cs']),
    }),
  )
  .handler(async ({ data }): Promise<LookupAnswer> => {
    const allowed = await mayLookUp(
      {
        origin: getRequestHeader('origin') ?? null,
        host: getRequestHeader('host') ?? null,
        ip: getRequestHeader('cf-connecting-ip') ?? null,
      },
      lookupLimiter(),
    )
    // A request that did not come from the app's own page gets the answer of a shop that is out of reach.
    if (allowed === 'forbidden') return { status: 'unreachable' }
    if (allowed === 'slow-down') return { status: 'slow-down' }
    return lookUpProduct(data.url, data.locale)
  })
