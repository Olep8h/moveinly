// The two prompts of the measurement. A is the product's (`src/server/planDrafts/prompt.ts`): it
// states the task and the rules; B adds a procedure: read the labels first, then measure, then
// draw, then check. `frame` says what the coordinates are.
import {
  LABELS_NOTE,
  PLAN_TASK,
  pictureFrame,
} from '#/server/planDrafts/prompt'

export type PromptId = 'A' | 'B'

export function frameOf(
  input: { kind: 'picture'; width: number; height: number } | { kind: 'pdf' },
): string {
  return input.kind === 'picture'
    ? pictureFrame(input.width, input.height)
    : 'Coordinates are thousandths of the page as it is shown: x from 0 at the left edge to 1000 at the right edge, y from 0 at the top edge to 1000 at the bottom edge. Give the scale as millimetres per thousandth of the page width.'
}

const PROCEDURE = `
Work in this order:
1. List every label (room names, numbers, areas, dimensions, the scale) with where it stands, in "labels".
2. Work out the scale from them.
3. Draw the contours and openings.
4. Check before answering: for each room with a labelled area, your contour's area at your scale should be within about 10% of it; contours do not overlap; every room label lies inside its contour. Fix what fails.`

export function promptText(prompt: PromptId, frame: string): string {
  return `${PLAN_TASK}${prompt === 'B' ? PROCEDURE : LABELS_NOTE}\n\n${frame}`
}
