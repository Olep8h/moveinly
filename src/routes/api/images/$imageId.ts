import { createFileRoute } from '@tanstack/react-router'
import { userIdFromCookies } from '#/server/auth'
import { getDb } from '#/server/db'
import { answerImageRequest } from '#/server/images/api'
import { imageStorage } from '#/server/images/storage'
import { referencedImageIds } from '#/server/projects/store'

const handle = async (request: Request, imageId: string) => {
  const userId = await userIdFromCookies(request.headers.get('cookie'))
  const db = getDb()
  return answerImageRequest(request, imageId, {
    userId,
    storage: imageStorage(),
    referenced: db && userId ? () => referencedImageIds(db, userId) : undefined,
  })
}

/** Plan images of the signed-in account: read one, or store one. */
export const Route = createFileRoute('/api/images/$imageId')({
  server: {
    handlers: {
      GET: ({ request, params }) => handle(request, params.imageId),
      PUT: ({ request, params }) => handle(request, params.imageId),
    },
  },
})
