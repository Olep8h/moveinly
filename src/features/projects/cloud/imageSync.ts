// Plan images between the browser database and the account. An image is a file that never
// changes (a replaced plan image is a new one), so there is nothing to merge: it is sent once,
// before the plan that points at it, and fetched once, before such a plan is taken in.
import type { ImageSize } from '#/domain'
import type { ProjectDatabase } from '../database'

export interface ImageFile {
  data: ArrayBuffer
  type: string
  name: string
}

/** The account's images, as the server offers them. Calls reject when the server cannot be reached. */
export interface RemoteImages {
  /**
   * 'refused' when the server will not have this file (too large, not an image, the account is
   * full); 'no-storage' when it keeps no images at all.
   */
  put: (id: string, file: ImageFile) => Promise<'ok' | 'refused' | 'no-storage'>
  get: (id: string) => Promise<ImageFile | null>
}

export type ImageOutcome =
  | 'ok'
  /** The server could not be reached: try again later. */
  | 'offline'
  /** There is no such image to send, or to fetch. */
  | 'missing'
  | 'refused'
  /** The server was reached, but keeps no images: the image stays in this browser. */
  | 'no-storage'

export interface ImageSync {
  /**
   * True when there is nothing left to do about sending the image: the account has it, the
   * server has refused it, or there is no such image here.
   */
  isSettled: (id: string) => Promise<boolean>
  upload: (id: string) => Promise<ImageOutcome>
  /** Makes sure the image is in this browser, fetching it from the account if it is not. */
  fetch: (
    id: string,
  ) => Promise<Exclude<ImageOutcome, 'refused' | 'no-storage'>>
}

export function createImageSync(options: {
  ownerId: string
  database: ProjectDatabase
  remote: RemoteImages
  readSize: (blob: Blob) => Promise<ImageSize>
  now?: () => number
}): ImageSync {
  const { ownerId, database, remote } = options
  const now = options.now ?? Date.now

  return {
    isSettled: async (id) => {
      const record = await database.images.get(id)
      return (
        !record || record.uploadedBy === ownerId || record.refusedBy === ownerId
      )
    },

    upload: async (id) => {
      const record = await database.images.get(id)
      if (!record) return 'missing'
      if (record.uploadedBy === ownerId) return 'ok'
      if (record.refusedBy === ownerId) return 'refused'
      const data = record.data ?? (await record.blob?.arrayBuffer())
      const type = record.type ?? record.blob?.type
      if (!data || !type) return 'missing'
      let result: 'ok' | 'refused' | 'no-storage'
      try {
        result = await remote.put(id, { data, type, name: record.name })
      } catch {
        return 'offline'
      }
      // Nothing to remember: the server may have a storage the next time.
      if (result === 'no-storage') return result
      await database.images.update(
        id,
        result === 'ok' ? { uploadedBy: ownerId } : { refusedBy: ownerId },
      )
      return result
    },

    fetch: async (id) => {
      if (await database.images.get(id)) return 'ok'
      let file: ImageFile | null
      try {
        file = await remote.get(id)
      } catch {
        return 'offline'
      }
      if (!file) return 'missing'
      let size: ImageSize
      try {
        size = await options.readSize(
          new Blob([file.data], { type: file.type }),
        )
      } catch {
        // Not something this browser can draw: as good as not there.
        return 'missing'
      }
      await database.images.put({
        id,
        data: file.data,
        type: file.type,
        name: file.name,
        width: size.width,
        height: size.height,
        addedAt: now(),
        uploadedBy: ownerId,
      })
      return 'ok'
    },
  }
}
