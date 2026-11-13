import { createImageStore } from '#/features/editor/underlay/imageStore'
import type { ImageSize } from '#/domain'
import type { UnderlayImageStore } from '#/features/editor/underlay/imageStore'
import type { ProjectDatabase } from './database'

/** Plan images kept in the browser database, so that they are still there after a reload. */
export function createDexieImageStore(
  database: ProjectDatabase,
  readSize?: (blob: Blob) => Promise<ImageSize>,
): UnderlayImageStore {
  return createImageStore(
    {
      put: async (image) => {
        await database.images.put(image)
      },
      get: async (id) => (await database.images.get(id)) ?? null,
      remove: (id) => database.images.delete(id),
    },
    readSize,
  )
}
