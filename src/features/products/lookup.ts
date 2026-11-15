// Asking the app's server to read a shop's page (the browser cannot: other sites do not let
// a page of ours read theirs).
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { lookUpProduct } from '#/server/products/fetch'

export const lookUpProductFn = createServerFn({ method: 'POST' })
  .validator(
    z.strictObject({
      url: z.string().max(2000),
      locale: z.enum(['en', 'cs']),
    }),
  )
  .handler(({ data }) => lookUpProduct(data.url, data.locale))
