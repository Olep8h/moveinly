// "Use this draft": the plan goes to the editor of its project through `sessionStorage` (one key,
// this tab only), and the editor puts it on the plan as one undo step, so one Undo takes the
// draft away and leaves the picture. A draft left longer than ten minutes, or meant for another
// project, is not taken. The box of "From the size of your flat" goes the same way, with the
// layout the flat has, which tells the two apart.
import { z } from 'zod'
import { LAYOUTS, parsePlan } from '#/domain'
import type { Layout, PlanDocument } from '#/domain'

export const DRAFT_HAND_OFF_KEY = 'moveinly:place-draft'
const MAX_AGE_MS = 10 * 60_000

const handOffSchema = z.object({
  projectId: z.string(),
  at: z.number(),
  plan: z.unknown(),
  layout: z.enum(LAYOUTS).optional(),
})

export interface HandedOffPlan {
  plan: PlanDocument
  /** The flat's layout when the plan is a box made from its size; undefined for a draft. */
  layout?: Layout
}

interface StorageOptions {
  storage?: Storage
  now?: number
}

export function handOffDraft(
  plan: PlanDocument,
  projectId: string,
  {
    layout,
    storage = window.sessionStorage,
    now = Date.now(),
  }: StorageOptions & { layout?: Layout } = {},
): void {
  storage.setItem(
    DRAFT_HAND_OFF_KEY,
    JSON.stringify({ projectId, at: now, plan, layout }),
  )
}

/** The draft left for `projectId`, taken once: it is gone from storage afterwards. */
export function takeHandedOffDraft(
  projectId: string,
  { storage = window.sessionStorage, now = Date.now() }: StorageOptions = {},
): HandedOffPlan | null {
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
    return { plan: parsePlan(parsed.data.plan), layout: parsed.data.layout }
  } catch {
    return null
  }
}
