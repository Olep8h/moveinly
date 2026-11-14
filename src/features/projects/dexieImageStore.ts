import { createImageStore } from '#/features/editor/underlay/imageStore'
import type { ImageSize } from '#/domain'
import type { UnderlayImageStore } from '#/features/editor/underlay/imageStore'
import type { ProjectDatabase } from './database'

/**
 * Plan images kept in the browser database, so that they are still there after a reload.
 * Removing an image does not delete its file: the plan in storage may still point at it until
 * the next save, and a tab that dies in between must find it again. Files nothing points at
 * are deleted later by `ProjectRepository.sweepImages`.
 */
export function createDexieImageStore(
  database: ProjectDatabase,
  options: {
    readSize?: (blob: Blob) => Promise<ImageSize>
    now?: () => number
  } = {},
): UnderlayImageStore {
  const now = options.now ?? Date.now
  return createImageStore(
    {
      put: async (image) => {
        const { blob, ...rest } = image
        await database.images.put({
          ...rest,
          data: await blob.arrayBuffer(),
          type: blob.type,
          addedAt: now(),
        })
      },
      get: async (id) => {
        const record = await database.images.get(id)
        if (!record) return null
        const { id: imageId, name, width, height } = record
        const blob =
          record.blob ??
          new Blob(record.data ? [record.data] : [], { type: record.type })
        return { id: imageId, name, width, height, blob }
      },
      remove: async () => {},
    },
    options.readSize,
  )
}
