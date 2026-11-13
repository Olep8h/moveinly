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

export type ImageRejection = 'unsupported-type' | 'too-large' | 'unreadable'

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
 * In memory until M6; a browser storage (Dexie) implementation replaces it then,
 * which is why the interface is asynchronous.
 */
export interface UnderlayImageStore {
  add: (file: File) => Promise<AddImageResult>
  get: (id: string) => Promise<StoredImage | null>
  remove: (id: string) => Promise<void>
}

/** Decodes the image far enough to learn its size. Browser only. */
async function readImageSize(blob: Blob): Promise<ImageSize> {
  const bitmap = await createImageBitmap(blob)
  const size = { width: bitmap.width, height: bitmap.height }
  bitmap.close()
  return size
}

export function createMemoryImageStore(
  readSize: (blob: Blob) => Promise<ImageSize> = readImageSize,
): UnderlayImageStore {
  const images = new Map<string, StoredImage>()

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
      images.set(image.id, image)
      return { ok: true, image }
    },
    get: async (id) => images.get(id) ?? null,
    remove: async (id) => {
      images.delete(id)
    },
  }
}
