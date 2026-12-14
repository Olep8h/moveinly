// Which sentence the person reads for each warning of a draft (`DraftWarning`, S3, and the
// model's codes), and that sentence in the current language (`warningText`). A code this app does
// not know yet (a newer server) still shows: with the model's own sentence when it has one, else
// a plain "check the draft".
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { DraftWarning, ScaleSource } from '#/domain'

export type WarningLine =
  | {
      key:
        | 'other-levels'
        | 'sketch'
        | 'curved-walls'
        | 'cut-off'
        | 'no-scale'
        | 'height-step-unnamed'
        | 'dashed-partition-unnamed'
        | 'unknown'
    }
  | {
      key: 'scale-doubt'
      used: ScaleSource | null
      other: { source: ScaleSource; percent: number } | null
      room: {
        name: string
        labelled: number
        byScale: number
        source: ScaleSource
      } | null
    }
  | { key: 'height-step'; room: string }
  | { key: 'dashed-partition'; room: string }
  | { key: 'quoted'; text: string }
  | {
      key: 'scale-mismatch'
      used: ScaleSource | null
      labelled: number
      drawn: number
    }
  | { key: 'area-mismatch'; room: string; labelled: number; drawn: number }
  | { key: 'room-left-out'; room: string }
  | { key: 'openings-left-out'; count: number }
  | { key: 'door-direction'; count: number }

/** Every warning as the app knows it, and any other code a newer server may send. */
type AnyWarning = DraftWarning | { code: string; text?: unknown }

const PLAIN = new Set([
  'other-levels',
  'sketch',
  'curved-walls',
  'cut-off',
  'no-scale',
])
const SOURCES: readonly string[] = ['dimension', 'scale-bar', 'area']

const fieldOf = (value: unknown, field: string): unknown =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)[field]
    : undefined
const sourceOf = (value: unknown): ScaleSource | null =>
  typeof value === 'string' && SOURCES.includes(value)
    ? (value as ScaleSource)
    : null
const numberOf = (value: unknown): number => Number(value) || 0

/** What disagrees, read defensively: a part that is not as expected is left out. */
function doubtOf(warning: object): WarningLine {
  const other = fieldOf(warning, 'other')
  const room = fieldOf(warning, 'room')
  const otherSource = sourceOf(fieldOf(other, 'source'))
  const roomSource = sourceOf(fieldOf(room, 'source'))
  const roomName = fieldOf(room, 'name')
  return {
    key: 'scale-doubt',
    used: sourceOf(fieldOf(warning, 'used')),
    other: otherSource
      ? { source: otherSource, percent: numberOf(fieldOf(other, 'percent')) }
      : null,
    room:
      roomSource && typeof roomName === 'string' && roomName !== ''
        ? {
            name: roomName,
            labelled: numberOf(fieldOf(room, 'labelled')),
            byScale: numberOf(fieldOf(room, 'byScale')),
            source: roomSource,
          }
        : null,
  }
}

export function warningLine(warning: AnyWarning): WarningLine {
  const code: string = warning.code
  if (PLAIN.has(code)) return { key: code } as WarningLine
  const room = fieldOf(warning, 'room')
  const text = fieldOf(warning, 'text')
  const named = typeof room === 'string' && room !== ''
  switch (code) {
    case 'scale-doubt':
      return doubtOf(warning)
    case 'height-step':
      return named
        ? { key: 'height-step', room }
        : { key: 'height-step-unnamed' }
    case 'dashed-partition':
      return named
        ? { key: 'dashed-partition', room }
        : { key: 'dashed-partition-unnamed' }
    case 'scale-mismatch':
      return {
        key: 'scale-mismatch',
        used: sourceOf(fieldOf(warning, 'used')),
        labelled: numberOf(fieldOf(warning, 'labelled')),
        drawn: numberOf(fieldOf(warning, 'drawn')),
      }
    case 'area-mismatch':
      return {
        key: 'area-mismatch',
        room: String(room ?? ''),
        labelled: numberOf(fieldOf(warning, 'labelled')),
        drawn: numberOf(fieldOf(warning, 'drawn')),
      }
    case 'room-left-out':
      return { key: 'room-left-out', room: String(room ?? '') }
    case 'openings-left-out':
    case 'door-direction':
      return { key: code, count: numberOf(fieldOf(warning, 'count')) }
  }
  return typeof text === 'string' && text.trim() !== ''
    ? { key: 'quoted', text: text.trim() }
    : { key: 'unknown' }
}

/** The room a line is about, to point at on the preview; null when it is about the whole draft. */
export function roomOfLine(line: WarningLine): string | null {
  switch (line.key) {
    case 'area-mismatch':
    case 'height-step':
    case 'dashed-partition':
      return line.room
    case 'scale-doubt':
      return line.room?.name ?? null
    default:
      return null
  }
}

/** The scale warnings, which calibration answers: they go once the person has set the scale. */
export const isScaleLine = (line: WarningLine): boolean =>
  line.key === 'no-scale'

const area = (value: number) =>
  new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }).format(value)

/** "by the scale bar": which reading a size comes from. */
function byWhat(source: ScaleSource | null): string {
  if (source === 'dimension') return m.picture_w_by_dimension()
  if (source === 'scale-bar') return m.picture_w_by_scale_bar()
  if (source === 'area') return m.picture_w_by_area()
  return m.picture_w_by_draft()
}

/** "The draft follows the scale bar.", or nothing when the draft does not say. */
function follows(source: ScaleSource | null): string[] {
  if (source === 'dimension') return [m.picture_w_follows_dimension()]
  if (source === 'scale-bar') return [m.picture_w_follows_scale_bar()]
  if (source === 'area') return [m.picture_w_follows_area()]
  return []
}

/** Two readings of one kind (two dimensions, two rooms' areas) that disagree. */
function sameSource(source: ScaleSource | null, percent: number): string {
  if (source === 'area') return m.picture_w_doubt_areas({ percent })
  if (source === 'dimension') return m.picture_w_doubt_dimensions({ percent })
  return m.picture_w_scale_doubt()
}

/** Which numbers on the sheet disagree, which the draft follows, and what to check. */
function doubtText(line: Extract<WarningLine, { key: 'scale-doubt' }>) {
  const lead = line.room
    ? m.picture_w_doubt_room({
        by: byWhat(line.room.source),
        room: line.room.name,
        byScale: area(line.room.byScale),
        labelled: area(line.room.labelled),
      })
    : line.other && line.other.source === line.used
      ? sameSource(line.used, Math.abs(line.other.percent))
      : line.other
        ? m.picture_w_doubt_readings({
            by: byWhat(line.other.source),
            other: byWhat(line.used),
            percent: Math.abs(line.other.percent),
          })
        : m.picture_w_scale_doubt()
  return [lead, ...follows(line.used), m.picture_w_check_length()].join(' ')
}

/** The line in the current language; empty for a quoted note, which is shown as written. */
export function warningText(line: WarningLine): string {
  switch (line.key) {
    case 'other-levels':
      return m.picture_w_levels()
    case 'sketch':
      return m.picture_w_sketch()
    case 'curved-walls':
      return m.picture_w_curved()
    case 'cut-off':
      return m.picture_w_cutoff()
    case 'scale-doubt':
      return doubtText(line)
    case 'no-scale':
      return m.picture_w_noscale()
    case 'height-step':
      return m.picture_w_height({ room: line.room })
    case 'height-step-unnamed':
      return m.picture_w_height_unnamed()
    case 'dashed-partition':
      return m.picture_w_dashed({ room: line.room })
    case 'dashed-partition-unnamed':
      return m.picture_w_dashed_unnamed()
    case 'scale-mismatch':
      return [
        m.picture_w_scale_mismatch({
          by: byWhat(line.used === 'area' ? null : line.used),
          labelled: area(line.labelled),
          drawn: area(line.drawn),
        }),
        m.picture_w_check_length(),
      ].join(' ')
    case 'area-mismatch':
      return m.picture_w_area({
        room: line.room,
        drawn: area(line.drawn),
        labelled: area(line.labelled),
      })
    case 'room-left-out':
      return m.picture_w_room_left({ room: line.room })
    case 'openings-left-out':
      return m.picture_w_openings_left({ count: line.count })
    case 'door-direction':
      return m.picture_w_door_direction({ count: line.count })
    case 'unknown':
      return m.picture_w_unknown()
    case 'quoted':
      return ''
  }
}
