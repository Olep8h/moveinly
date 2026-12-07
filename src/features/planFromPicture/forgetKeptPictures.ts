import { browserStorage } from '#/features/projects/browserStorage'
import { keptPicturesOf } from './keptPictures'

/**
 * The account leaves this browser (signed out, its session ended, closed): the pictures of its
 * plan readings go with its projects. Browser only.
 */
export async function forgetKeptPictures(ownerId: string): Promise<void> {
  await keptPicturesOf(browserStorage().database, ownerId).removeAll()
}
