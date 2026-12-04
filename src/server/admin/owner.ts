// Who the owner's pages (`/admin/feedback` and `/api/admin/*`) answer: the accounts whose ids are
// in the Worker secret `OWNER_USER_IDS` (comma-separated). Decided by the session's user id on the
// server, never by an address in the browser. Without the secret nobody is the owner.

/** The owner's account ids in the secret: trimmed, empty entries left out. */
export const ownerIdList = (ids: string | undefined): string[] =>
  (ids ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter((id) => id !== '')

/** True when `userId` is one of the comma-separated `ids`. Entries are trimmed; empty ones never match. */
export function isOwner(
  userId: string | null,
  ids: string | undefined,
): boolean {
  if (userId === null || userId === '') return false
  return ownerIdList(ids).includes(userId)
}

/** True when the secret names at least one owner. */
export const hasOwners = (ids: string | undefined): boolean =>
  ownerIdList(ids).length > 0

/** The secret as the Worker has it: a string, or nothing. */
export const ownerIdsOf = (value: unknown): string | undefined =>
  typeof value === 'string' ? value : undefined
