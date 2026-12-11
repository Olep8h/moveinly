// Which files of the plan images' bucket are copied, and where each goes in the archive.
// A key is `<encodeURIComponent(owner id)>/<image id>` (src/server/images/api.ts, `imageKey`).
import { SKIPPED_IMAGE_PREFIXES } from './settings'

/** One part of a key, safe as a file name: what `encodeURIComponent` and a UUID give, never `.` or `..`. */
const SAFE_PART = /^[A-Za-z0-9_.!~*'()%-]+$/

export const isCopied = (key: string): boolean =>
  !SKIPPED_IMAGE_PREFIXES.some((prefix) => key.startsWith(prefix))

/**
 * The file's path in the archive (the key itself), or null when the key cannot be one safely:
 * the job then fails rather than write outside its folder.
 */
export function archivePath(key: string): string | null {
  const parts = key.split('/')
  if (parts.length !== 2) return null
  return parts.every(
    (part) => SAFE_PART.test(part) && part !== '.' && part !== '..',
  )
    ? key
    : null
}

/** The key a project's plan image has, as the app writes it. */
export const imageKeyOf = (ownerId: string, imageId: string): string =>
  `${encodeURIComponent(ownerId)}/${imageId.toLowerCase()}`
