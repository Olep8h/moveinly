// The accounts the funnel does not count: the owner's (`OWNER_USER_IDS`, which also open the
// owner's pages) and the owner's test accounts (`FUNNEL_EXCLUDED_IDS`, which open nothing).
// Both are comma-separated Worker secrets; their events stay in the table and are only not counted.
import { ownerIdList } from '#/server/admin/owner'

/** Every account in either list, once, trimmed, empty entries left out. */
export const notCountedIds = (
  ownerIds: string | undefined,
  excludedIds: string | undefined,
): string[] => [
  ...new Set([...ownerIdList(ownerIds), ...ownerIdList(excludedIds)]),
]
