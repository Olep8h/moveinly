import { createFileRoute } from '@tanstack/react-router'
import { waitUntil } from 'cloudflare:workers'
import { answerProductImage } from '#/server/productImages/proxy'
import { workerCache } from '#/server/productImages/workerCache'

/** A product picture of a catalogue shop, fetched and cached by our Worker (`proxy.ts`). */
export const Route = createFileRoute('/api/product-image')({
  server: {
    handlers: {
      GET: ({ request }) =>
        answerProductImage(request, {
          cache: workerCache(),
          fetch: (input, init) => fetch(input, init),
          waitUntil,
        }),
    },
  },
})
