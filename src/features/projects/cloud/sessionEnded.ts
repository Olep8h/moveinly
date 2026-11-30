import { removeOwnerProjectsOffline, resetAccountSync } from './accountSync'
import { resetPushSession } from './pushToAccount'

/**
 * The session of `ownerId` ended without our sign-out (it expired, or the person signed out in
 * another tab or device): what the account has leaves this browser, unsent work stays hidden
 * until it signs in here again, and nothing goes on in its name.
 */
export async function handleSessionEnded(ownerId: string): Promise<void> {
  try {
    await removeOwnerProjectsOffline(ownerId)
  } finally {
    resetAccountSync()
    resetPushSession()
  }
}
