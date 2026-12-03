import { createFileRoute } from '@tanstack/react-router'
import { answerProductImage } from '#/server/productImages/proxy'

/** A product picture of a catalogue shop, fetched by our Worker and cached by Cloudflare (`proxy.ts`). */
export const Route = createFileRoute('/api/product-image')({
  server: {
    handlers: {
      GET: ({ request }) =>
        answerProductImage(request, {
          fetch: (input, init) => fetch(input, init),
        }),
    },
  },
})
