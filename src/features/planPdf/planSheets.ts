// The whole document: which sheets it has and in which order. A sheet more (a shopping list with
// prices, variant 3C) or one less (no rooms, variant 3A) is a line here.
import { drawFrame } from './frame'
import { overviewSheet } from './overviewSheet'
import { roomNames } from './roomTexts'
import { roomSheets } from './roomSheet'
import type { PlanDocument } from '#/domain'
import type { SheetDraft } from './overviewSheet'
import type { MeasureText, Sheet } from './sheet'

export interface PlanSheetsInput {
  name: string
  plan: PlanDocument
  /** As it is written, in the page's language. */
  date: string
}

/** Empty when nothing is drawn on the plan. */
export function planSheets(
  { name, plan, date }: PlanSheetsInput,
  measure: MeasureText,
): Sheet[] {
  const names = roomNames(plan)
  const drafts: SheetDraft[] = [
    overviewSheet(plan, measure) ?? [],
    plan.rooms.flatMap((room) =>
      roomSheets(plan, room, names.get(room.id) ?? '', measure),
    ),
  ].flat()
  return drafts.map(
    ({ width, height, shapes, title, facts, scale }, index) => ({
      width,
      height,
      shapes: [
        ...shapes,
        ...drawFrame(
          { width, height },
          {
            project: name,
            title,
            facts,
            date,
            page: index + 1,
            pageCount: drafts.length,
          },
          scale ?? undefined,
        ),
      ],
    }),
  )
}
