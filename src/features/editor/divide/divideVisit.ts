// The dividing panel outlives a reload of the tab: which project it is open in, and the flat's
// layout. In `sessionStorage`, which may refuse: then the panel lasts as long as the page.
import { z } from 'zod'
import { LAYOUTS } from '#/domain'
import type { DivideGuideState } from '../state/types'

export const DIVIDE_KEY = 'moveinly:divide'

const storedSchema = z.object({
  projectId: z.string(),
  layout: z.enum(LAYOUTS),
})

type DivideStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function read(storage: DivideStorage) {
  try {
    const text = storage.getItem(DIVIDE_KEY)
    if (text === null) return null
    const parsed = storedSchema.safeParse(JSON.parse(text))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export function readDivide(
  storage: DivideStorage,
  projectId: string,
): DivideGuideState | null {
  const stored = read(storage)
  return stored?.projectId === projectId ? { layout: stored.layout } : null
}

export function writeDivide(
  storage: DivideStorage,
  projectId: string,
  guide: DivideGuideState | null,
): void {
  try {
    if (guide !== null)
      storage.setItem(
        DIVIDE_KEY,
        JSON.stringify({ projectId, layout: guide.layout }),
      )
    else if (read(storage)?.projectId === projectId)
      storage.removeItem(DIVIDE_KEY)
  } catch {
    // The panel lasts as long as the page then.
  }
}
