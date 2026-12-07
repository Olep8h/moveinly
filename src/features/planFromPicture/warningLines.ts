// Which sentence the person reads for each warning of a draft (`DraftWarning`, S3, and the
// model's codes). Pure: the component turns a line into the current language's text. A code this
// app does not know yet (a newer server) still shows: with the model's own sentence when it has
// one, else a plain "check the draft".
import type { DraftWarning } from '#/domain'

export type WarningLine =
  | {
      key:
        | 'other-levels'
        | 'sketch'
        | 'curved-walls'
        | 'cut-off'
        | 'scale-doubt'
        | 'no-scale'
        | 'height-step-unnamed'
        | 'unknown'
    }
  | { key: 'height-step'; room: string }
  | { key: 'quoted'; text: string }
  | { key: 'scale-mismatch'; percent: number }
  | { key: 'area-mismatch'; room: string; labelled: number; drawn: number }
  | { key: 'room-left-out'; room: string }
  | { key: 'openings-left-out'; count: number }

/** Every warning as the app knows it, and any other code a newer server may send. */
type AnyWarning = DraftWarning | { code: string; text?: unknown }

const PLAIN = new Set([
  'other-levels',
  'sketch',
  'curved-walls',
  'cut-off',
  'scale-doubt',
  'no-scale',
])

const textOf = (warning: object, field: string): unknown =>
  (warning as Record<string, unknown>)[field]

export function warningLine(warning: AnyWarning): WarningLine {
  const code: string = warning.code
  if (PLAIN.has(code)) return { key: code } as WarningLine
  const room = textOf(warning, 'room')
  const text = textOf(warning, 'text')
  switch (code) {
    case 'height-step':
      return typeof room === 'string' && room !== ''
        ? { key: 'height-step', room }
        : { key: 'height-step-unnamed' }
    case 'scale-mismatch':
      return {
        key: 'scale-mismatch',
        percent: Math.abs(Number(textOf(warning, 'percent')) || 0),
      }
    case 'area-mismatch':
      return {
        key: 'area-mismatch',
        room: String(room ?? ''),
        labelled: Number(textOf(warning, 'labelled')) || 0,
        drawn: Number(textOf(warning, 'drawn')) || 0,
      }
    case 'room-left-out':
      return { key: 'room-left-out', room: String(room ?? '') }
    case 'openings-left-out':
      return {
        key: 'openings-left-out',
        count: Number(textOf(warning, 'count')) || 0,
      }
  }
  return typeof text === 'string' && text.trim() !== ''
    ? { key: 'quoted', text: text.trim() }
    : { key: 'unknown' }
}

/** The room a line is about, to point at on the preview; null when it is about the whole draft. */
export function roomOfLine(line: WarningLine): string | null {
  return line.key === 'area-mismatch' || line.key === 'height-step'
    ? line.room
    : null
}

/** The scale warnings, which calibration answers: they go once the person has set the scale. */
export const isScaleLine = (line: WarningLine): boolean =>
  line.key === 'no-scale'
