// The product's conversion (`fromDraft`) run on a stored answer: the answer is taken to the
// prepared picture's pixels first (PDF answers are in thousandths of the page), and the plan's
// rooms come back in those pixels, so they can be scored against the truth.
import { fromDraft } from '#/domain'
import type { Draft, PlanDocument } from '#/domain'
import { toPixels } from './scoring'
import type { Frame, Pt } from './scoring'

export function inPixels(
  draft: Draft,
  frame: Frame,
  W: number,
  H: number,
): Draft {
  if (frame.kind === 'picture') return draft
  const px = (p: Pt) => toPixels(p, frame, W, H)
  return {
    ...draft,
    scale: {
      ...draft.scale,
      mmPerPixel:
        draft.scale.mmPerPixel === null
          ? null
          : (draft.scale.mmPerPixel * 1000) / W,
    },
    outline: draft.outline?.map(px) ?? null,
    rooms: draft.rooms.map((room) => ({
      ...room,
      contour: room.contour.map(px),
    })),
    openings: draft.openings.map((o) => ({
      ...o,
      from: px(o.from),
      to: px(o.to),
    })),
  }
}

/** The converted plan and its rooms in the picture's pixels; null when no plan came out. */
export function convert(
  draft: Draft,
  frame: Frame,
  W: number,
  H: number,
): { plan: PlanDocument; rooms: Pt[][]; leftOut: number } | null {
  const result = fromDraft(inPixels(draft, frame, W, H), {
    width: W,
    height: H,
  })
  if (result.status !== 'ok') return null
  const k = result.mmPerPixel
  return {
    plan: result.plan,
    rooms: result.plan.rooms.map((room) =>
      room.points.map((p) => ({ x: p.x / k, y: p.y / k })),
    ),
    leftOut: result.warnings.filter((w) => w.code === 'room-left-out').length,
  }
}
