// What each step of the quiz is called and asks.
import { MAX_MATERIALS, MAX_PALETTES, QUIZ_ROUNDS, ROUND_IDS } from '#/domain'
import { m } from '#/paraglide/messages'
import { roomName } from './names'
import type { QuizStep } from './quizRun'

export function stepLabel(step: QuizStep): string {
  if (step.kind === 'round') {
    const room = QUIZ_ROUNDS[step.number - 1].room
    return `${m.style_round_label({ number: step.number, total: ROUND_IDS.length })} · ${roomName(room)}`
  }
  if (step.kind === 'duel')
    return step.index === 0 ? m.style_duel_label() : m.style_duel_again_label()
  return step.kind === 'palettes' ? m.style_palettes() : m.style_materials()
}

export function stepHint(step: QuizStep): string {
  if (step.kind === 'round') return m.style_round_hint()
  if (step.kind === 'duel') return m.style_duel_hint()
  return step.kind === 'palettes'
    ? m.style_palettes_hint()
    : m.style_materials_hint()
}

/** Said when one more than allowed was picked. */
export function tooManyText(step: QuizStep): string {
  if (step.kind === 'palettes')
    return m.style_too_many_palettes({ count: MAX_PALETTES })
  if (step.kind === 'materials')
    return m.style_too_many_materials({ count: MAX_MATERIALS })
  return m.style_too_many()
}
