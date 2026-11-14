// The account's plan images over the app's own server (`/api/images/<id>`).
import type { RemoteImages } from './imageSync'

/** Answers that sending the same file again will not change. */
const REFUSALS = new Set([400, 413, 415])

export function remoteImagesOf(ownerId: string): RemoteImages {
  const headers = { 'x-owner-id': ownerId }
  const address = (id: string) => `/api/images/${encodeURIComponent(id)}`
  return {
    put: async (id, file) => {
      const answer = await fetch(address(id), {
        method: 'PUT',
        headers: {
          ...headers,
          'content-type': file.type,
          'x-image-name': encodeURIComponent(file.name),
        },
        body: file.data,
      })
      if (answer.ok) return 'ok'
      if (REFUSALS.has(answer.status)) return 'refused'
      if (answer.status === 409) {
        const body: unknown = await answer.json().catch(() => null)
        if ((body as { status?: unknown } | null)?.status === 'limit')
          return 'refused'
      }
      throw new Error(`The image could not be sent: ${answer.status}`)
    },
    get: async (id) => {
      const answer = await fetch(address(id), { headers })
      // An id the server would never have stored is an image it does not have.
      if (answer.status === 404 || answer.status === 400) return null
      if (!answer.ok)
        throw new Error(`The image could not be fetched: ${answer.status}`)
      let name = ''
      try {
        name = decodeURIComponent(answer.headers.get('x-image-name') ?? '')
      } catch {
        // A name that cannot be read is no name.
      }
      return {
        data: await answer.arrayBuffer(),
        type: answer.headers.get('content-type') ?? '',
        name,
      }
    },
  }
}
