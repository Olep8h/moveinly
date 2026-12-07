// The owner's access-request filter lives in the page's address, like the feedback filters. Pure:
// a value edited by hand falls back to the default, never an error page.
import { z } from 'zod'
import { AI_REQUEST_FILTERS } from '#/server/aiAccess/limits'
import type { AiRequestFilter } from '#/server/aiAccess/limits'

/** As the address holds it: the default (`waiting`) is left out. */
export interface AiRequestsSearch {
  state: AiRequestFilter | undefined
}

const searchSchema = z.object({
  state: z.enum(AI_REQUEST_FILTERS).optional().catch(undefined),
})

export function aiRequestsSearchOf(
  search: Record<string, unknown>,
): AiRequestsSearch {
  return { state: searchSchema.parse(search).state }
}

export const aiFilterOf = (search: AiRequestsSearch): AiRequestFilter =>
  search.state ?? 'waiting'

/** A filter as the address keeps it. */
export const aiSearchOf = (filter: AiRequestFilter): AiRequestsSearch => ({
  state: filter === 'waiting' ? undefined : filter,
})
