import { createFileRoute } from '@tanstack/react-router'
import { userIdFromCookies } from '#/server/auth'
import { answerImageRequest } from '#/server/images/api'
import { imageStorage } from '#/server/images/storage'

const handle = async (request: Request, imageId: string) =>
  answerImageRequest(request, imageId, {
    userId: await userIdFromCookies(request.headers.get('cookie')),
    storage: imageStorage(),
  })

/** Plan images of the signed-in account: read one, or store one. */
export const Route = createFileRoute('/api/images/$imageId')({
  server: {
    handlers: {
      GET: ({ request, params }) => handle(request, params.imageId),
      PUT: ({ request, params }) => handle(request, params.imageId),
    },
  },
})
