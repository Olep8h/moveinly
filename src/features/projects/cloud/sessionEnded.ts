import { forgetKeptPictures } from '#/features/planFromPicture/forgetKeptPictures'
import { removeOwnerProjectsOffline, resetAccountSync } from './accountSync'
import { resetPushSession } from './pushToAccount'

/**
 * The session of `ownerId` ended without our sign-out (it expired, or the person signed out in
 * another tab or device): what the account has leaves this browser, unsent work stays hidden
 * until it signs in here again, the pictures of its plan readings go, and nothing goes on in its
 * name.
 */
export async function handleSessionEnded(ownerId: string): Promise<void> {
  try {
    await removeOwnerProjectsOffline(ownerId)
  } finally {
    // The pictures of its plan readings go too, whatever became of the projects.
    await forgetKeptPictures(ownerId).catch(() => {})
    resetAccountSync()
    resetPushSession()
  }
}
