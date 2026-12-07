// What the owner's attempts log keeps of a finished draft: how many rooms and openings the person
// was shown and the codes of the warnings on the result step, worked out as the browser works
// them out (`fromDraft` over the sheet the draft was read from, before the person sets a scale).
// Only codes: the model's own sentence (`other`) stays in the answer, which goes after 30 days.
// Pure.
import { fromDraft } from '#/domain'
import type { Draft } from '#/domain'

export interface GenerationSummary {
  rooms: number
  openings: number
  /** In the order the person sees them; a code once per warning (two rooms off: twice). */
  warnings: string[]
}

/** The conversion threw (it should not): the draft's own counts and the model's codes, marked. */
export const CONVERSION_FAILED = 'conversion-failed'

export function generationSummaryOf(
  draft: Draft,
  sheet: { width: number; height: number },
): GenerationSummary {
  try {
    const result = fromDraft(draft, sheet)
    if (result.status === 'not-a-plan')
      return { rooms: 0, openings: 0, warnings: [] }
    const warnings = result.warnings.map((warning) => warning.code)
    if (result.status === 'no-rooms') return { rooms: 0, openings: 0, warnings }
    return {
      rooms: result.plan.rooms.length,
      openings: result.plan.openings.length,
      warnings,
    }
  } catch {
    return {
      rooms: draft.rooms.length,
      openings: draft.openings.length,
      warnings: [
        ...draft.warnings.map((warning) => warning.code),
        CONVERSION_FAILED,
      ],
    }
  }
}
