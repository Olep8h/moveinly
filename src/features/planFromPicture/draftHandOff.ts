// "Use this draft": the plan goes to the editor of its project through `sessionStorage` (one key,
// this tab only), and the editor puts it on the plan as one undo step, so one Undo takes the
// draft away and leaves the picture. A draft left longer than ten minutes, or meant for another
// project, is not taken.
import { z } from 'zod'
import { parsePlan } from '#/domain'
import type { PlanDocument } from '#/domain'

export const DRAFT_HAND_OFF_KEY = 'moveinly:place-draft'
const MAX_AGE_MS = 10 * 60_000

const handOffSchema = z.object({
  projectId: z.string(),
  at: z.number(),
  plan: z.unknown(),
})

interface StorageOptions {
  storage?: Storage
  now?: number
}

export function handOffDraft(
  plan: PlanDocument,
  projectId: string,
  { storage = window.sessionStorage, now = Date.now() }: StorageOptions = {},
): void {
  storage.setItem(
    DRAFT_HAND_OFF_KEY,
    JSON.stringify({ projectId, at: now, plan }),
  )
}

/** The draft left for `projectId`, taken once: it is gone from storage afterwards. */
export function takeHandedOffDraft(
  projectId: string,
  { storage = window.sessionStorage, now = Date.now() }: StorageOptions = {},
): PlanDocument | null {
  let text: string | null
  try {
    text = storage.getItem(DRAFT_HAND_OFF_KEY)
  } catch {
    return null
  }
  if (text === null) return null
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    json = null
  }
  const parsed = handOffSchema.safeParse(json)
  if (!parsed.success) {
    storage.removeItem(DRAFT_HAND_OFF_KEY)
    return null
  }
  if (parsed.data.projectId !== projectId) return null
  storage.removeItem(DRAFT_HAND_OFF_KEY)
  if (now - parsed.data.at > MAX_AGE_MS || parsed.data.at > now) return null
  try {
    return parsePlan(parsed.data.plan)
  } catch {
    return null
  }
}
