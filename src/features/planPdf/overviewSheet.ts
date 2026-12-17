// The first sheet: the whole flat with its furniture, the name and area of each room, the length
// of its sides, and the flat over its outer walls.
import { formatArea, outerDimensions, planAreas, planBounds } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { drawDimension } from './drawDimension'
import { drawBuilding, drawItems, drawOpenings } from './drawPlan'
import {
  itemCaptions,
  nameObstacles,
  roomCaption,
  sideLengths,
} from './overviewTexts'
import { overviewLayout } from './paper'
import { placeNumbers } from './placeNumbers'
import { projectionInto } from './projection'
import { cm, roomNames } from './roomTexts'
import type { PlanDocument } from '#/domain'
import type { Projection } from './projection'
import type { MeasureText, Sheet, SheetShape } from './sheet'

/** The flat's own sizes stand this far from it; with their numbers they need `AROUND`, mm. */
const OUTER_OFFSET = 6
const AROUND = 11

export interface SheetDraft extends Sheet {
  title: string
  facts: string
  /** Null for a sheet of lists alone. */
  scale: number | null
}

/** The flat's width and depth over its outer walls. */
function outerSizes(
  plan: PlanDocument,
  { toPaper }: Projection,
  measure: MeasureText,
): SheetShape[] {
  const box = outerDimensions(plan)
  if (!box) return []
  const { x: left, y: top } = toPaper({ x: box.minX, y: box.minY })
  const { x: right, y: bottom } = toPaper({ x: box.maxX, y: box.maxY })
  const line = { cuts: [0, 1], offset: OUTER_OFFSET }
  const sizes = [
    drawDimension({
      ...line,
      start: { x: left, y: bottom },
      end: { x: right, y: bottom },
      outward: { x: 0, y: 1 },
      texts: [cm(box.maxX - box.minX)],
    }),
    drawDimension({
      ...line,
      start: { x: left, y: top },
      end: { x: left, y: bottom },
      outward: { x: -1, y: 0 },
      texts: [cm(box.maxY - box.minY)],
    }),
  ]
  return sizes.flatMap(({ lines, numbers }) => [
    ...lines,
    ...placeNumbers(numbers, { solid: [], lines: [] }, measure),
  ])
}

/** Null while nothing is drawn on the plan. */
export function overviewSheet(
  plan: PlanDocument,
  measure: MeasureText,
): SheetDraft | null {
  const bounds = planBounds(plan)
  if (!bounds) return null
  const { width, height, scale, drawing } = overviewLayout(
    {
      width: bounds.maxX - bounds.minX,
      height: bounds.maxY - bounds.minY,
    },
    AROUND,
  )
  const projection = projectionInto(bounds, scale, drawing)
  const names = roomNames(plan)
  const areas = planAreas(plan)
  const area = (mm2: number) => formatArea(mm2, getLocale())
  const obstacles = nameObstacles(plan)
  const texts = plan.rooms.flatMap((room) => [
    ...sideLengths(plan, room, projection, measure),
    ...roomCaption(
      plan,
      room,
      names.get(room.id) ?? '',
      obstacles,
      projection,
      measure,
    ),
  ])
  return {
    width,
    height,
    scale,
    title: m.plan_pdf_overview(),
    facts: [
      ...(areas.indoor > 0
        ? [m.plan_pdf_area({ area: area(areas.indoor) })]
        : []),
      ...(areas.outdoor > 0
        ? [m.plan_pdf_outdoor({ area: area(areas.outdoor) })]
        : []),
      m.plan_pdf_ceiling({ height: cm(plan.ceilingHeight) }),
      m.plan_pdf_scale({ scale }),
    ].join(' · '),
    shapes: [
      ...drawBuilding(plan, projection),
      ...drawOpenings(plan, plan.openings, projection),
      ...drawItems(plan.items, projection),
      ...itemCaptions(plan.items, texts, projection, measure),
      ...texts,
      ...outerSizes(plan, projection, measure),
    ],
  }
}
