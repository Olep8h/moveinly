import { createId } from '#/domain'
import type { ImageSize } from '#/domain'

/** Image formats accepted as a plan underlay. PDF import is a later phase. */
export const UNDERLAY_IMAGE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
] as const
export const MAX_UNDERLAY_IMAGE_BYTES = 25 * 1024 * 1024
/** Decoded size limit: 100 megapixels is about 400 MB of memory. */
export const MAX_UNDERLAY_IMAGE_PIXELS = 100_000_000

export type ImageRejection =
  | 'unsupported-type'
  | 'too-large'
  | 'unreadable'
  /** The storage refused it (no room left, storage blocked). */
  | 'not-stored'
  /** Stored, but the browser could not draw it. */
  | 'not-shown'

export interface StoredImage extends ImageSize {
  id: string
  blob: Blob
  /** File name, shown to the user. */
  name: string
}

export type AddImageResult =
  { ok: true; image: StoredImage } | { ok: false; reason: ImageRejection }

/**
 * Where underlay images live. The plan document only holds the image id.
 * Asynchronous, because the real one is browser storage (see `features/projects`).
 */
export interface UnderlayImageStore {
  add: (file: File) => Promise<AddImageResult>
  get: (id: string) => Promise<StoredImage | null>
  remove: (id: string) => Promise<void>
}

/** Decodes the image far enough to learn its size. Browser only. */
export async function readImageSize(blob: Blob): Promise<ImageSize> {
  const bitmap = await createImageBitmap(blob)
  const size = { width: bitmap.width, height: bitmap.height }
  bitmap.close()
  return size
}

/** The bare storage behind an image store: a map in memory, a table in the browser database. */
export interface ImageBackend {
  put: (image: StoredImage) => Promise<void>
  get: (id: string) => Promise<StoredImage | null>
  remove: (id: string) => Promise<void>
}

/**
 * An image store on top of any backend: it checks what is added (type, file size, pixel size)
 * and gives every image an id.
 */
export function createImageStore(
  backend: ImageBackend,
  readSize: (blob: Blob) => Promise<ImageSize> = readImageSize,
): UnderlayImageStore {
  return {
    add: async (file) => {
      if (!UNDERLAY_IMAGE_TYPES.some((type) => type === file.type)) {
        return { ok: false, reason: 'unsupported-type' }
      }
      if (file.size > MAX_UNDERLAY_IMAGE_BYTES)
        return { ok: false, reason: 'too-large' }

      let size: ImageSize
      try {
        size = await readSize(file)
      } catch {
        return { ok: false, reason: 'unreadable' }
      }
      if (!(size.width > 0) || !(size.height > 0))
        return { ok: false, reason: 'unreadable' }

      if (size.width * size.height > MAX_UNDERLAY_IMAGE_PIXELS) {
        return { ok: false, reason: 'too-large' }
      }

      const image: StoredImage = {
        id: createId(),
        blob: file,
        name: file.name,
        ...size,
      }
      await backend.put(image)
      return { ok: true, image }
    },
    get: backend.get,
    remove: backend.remove,
  }
}

/** An image store that forgets everything with the page: for tests, and for an editor without a project. */
export function createMemoryImageStore(
  readSize?: (blob: Blob) => Promise<ImageSize>,
): UnderlayImageStore {
  const images = new Map<string, StoredImage>()
  return createImageStore(
    {
      put: async (image) => {
        images.set(image.id, image)
      },
      get: async (id) => images.get(id) ?? null,
      remove: async (id) => {
        images.delete(id)
      },
    },
    readSize,
  )
}
