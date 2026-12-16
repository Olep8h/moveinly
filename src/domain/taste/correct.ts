// "More" and "Less" beside a style of the result: five levels, kept with the answers.
import type { StyleAdjustment, TasteAnswers, TasteAnswersV2 } from './answers'
import type { TasteStyleId } from './styles'

const MAX_LEVEL = 2

/** How far a style was moved: -2 to 2, 0 when it was not. */
export const styleLevel = (
  answers: TasteAnswersV2,
  style: TasteStyleId,
): number => answers.adjustments[style] ?? 0

/** The answers with a style one step up or down; the same ones at the end of the way. */
export function correctStyle(
  answers: TasteAnswersV2,
  style: TasteStyleId,
  step: 1 | -1,
): TasteAnswersV2 {
  const level = styleLevel(answers, style) + step
  if (Math.abs(level) > MAX_LEVEL) return answers
  const { [style]: _before, ...others } = answers.adjustments
  return {
    ...answers,
    adjustments:
      level === 0 ? others : { ...others, [style]: level as StyleAdjustment },
  }
}

/** Answers of the quiz as it is now: only those can be corrected. */
export const isCorrectable = (
  answers: TasteAnswers,
): answers is TasteAnswersV2 => answers.quizVersion === 2
