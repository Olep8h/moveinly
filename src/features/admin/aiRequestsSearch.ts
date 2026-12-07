// The owner's access-request filter and the attempts' account live in the page's address, like the
// feedback filters. Pure: a value edited by hand falls back to the default, never an error page.
import { z } from 'zod'
import { AI_REQUEST_FILTERS } from '#/server/aiAccess/limits'
import type { AiRequestFilter } from '#/server/aiAccess/limits'

/** As the address holds it: the defaults (`waiting`, every account) are left out. */
export interface AiRequestsSearch {
  state: AiRequestFilter | undefined
  /** The account whose attempts are shown. */
  owner: string | undefined
}

const searchSchema = z.object({
  state: z.enum(AI_REQUEST_FILTERS).optional().catch(undefined),
  owner: z.string().min(1).max(200).optional().catch(undefined),
})

export function aiRequestsSearchOf(
  search: Record<string, unknown>,
): AiRequestsSearch {
  const { state, owner } = searchSchema.parse(search)
  return { state, owner }
}

export const aiFilterOf = (search: AiRequestsSearch): AiRequestFilter =>
  search.state ?? 'waiting'

/** The account whose attempts are shown; null for every account. */
export const attemptsOwnerOf = (search: AiRequestsSearch): string | null =>
  search.owner ?? null

/** A filter and an account as the address keeps them. */
export const aiSearchOf = (
  filter: AiRequestFilter,
  owner: string | null = null,
): AiRequestsSearch => ({
  state: filter === 'waiting' ? undefined : filter,
  owner: owner ?? undefined,
})
