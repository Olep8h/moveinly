// What the person is told about a draft: the model's own warnings by code, and ours about the
// scale, the areas and what could not be placed. The app has a text for each code in en and cs;
// only `other` carries the model's own sentence. A doubt about the scale names the numbers that
// disagree, worked out here from the draft's readings and areas, never from the model's words.
import { polygonArea } from '../geometry/polygon'
import { roomName } from './names'
import type { Draft } from './schema'
import type { Point } from '../geometry/vec'

/** What a scale was read from. */
export type ScaleSource = 'dimension' | 'scale-bar' | 'area'

/** The sheet's numbers disagree; what disagrees, as far as the draft tells it. */
export interface ScaleDoubt {
  code: 'scale-doubt'
  /** What the draft's scale was read from; null when the draft does not say. */
  used: ScaleSource | null
  /** Another reading of the sheet, and how far its lengths are from the scale used (percent). */
  other: { source: ScaleSource; percent: number } | null
  /** The labelled room whose area by the other reading is furthest from its label (m²). */
  room: {
    name: string
    labelled: number
    byScale: number
    source: ScaleSource
  } | null
}

export type DraftWarning =
  | { code: 'other-levels' | 'sketch' | 'curved-walls' | 'cut-off' }
  | ScaleDoubt
  | { code: 'height-step'; room: string | null }
  /** A partition drawn dashed or marked optional: drawn as one room with the space behind it. */
  | { code: 'dashed-partition'; room: string | null }
  | { code: 'other'; text: string }
  | { code: 'no-scale' }
  /** The labelled areas (m², summed) against the same rooms by the draft's scale. */
  | {
      code: 'scale-mismatch'
      percent: number
      used: ScaleSource | null
      labelled: number
      drawn: number
    }
  | { code: 'area-mismatch'; room: string; labelled: number; drawn: number }
  | { code: 'room-left-out'; room: string }
  | { code: 'openings-left-out'; count: number }
  /** Doors put in with the usual direction, because the draft did not say which way they open. */
  | { code: 'door-direction'; count: number }

/** A room's area may differ from its label by this share before it is a warning. */
const AREA_TOLERANCE = 0.1
/** The labelled areas may say the scale is off by this share before it is a warning. */
const SCALE_TOLERANCE = 0.05

const roomOrNull = (room: string | null) =>
  room ? roomName(room) || null : null

/** The model's warnings, each once; a sketch and several levels are named even when it forgot. */
export function modelWarnings(draft: Draft): DraftWarning[] {
  const out: DraftWarning[] = draft.warnings.map((warning): DraftWarning => {
    switch (warning.code) {
      case 'height-step':
      case 'dashed-partition':
        return { code: warning.code, room: roomOrNull(warning.room) }
      case 'other':
        return { code: 'other', text: warning.text.trim() }
      case 'scale-doubt':
        // Its details come with the rooms (`scaleDoubt`); the model's words are not shown.
        return { code: 'scale-doubt', used: null, other: null, room: null }
      default:
        return { code: warning.code }
    }
  })
  if (draft.kind === 'sketch') out.push({ code: 'sketch' })
  if (draft.levelsOnSheet > 1) out.push({ code: 'other-levels' })
  const seen = new Set<string>()
  return out.filter((warning) => {
    if (warning.code === 'other' && warning.text === '') return false
    const key = JSON.stringify(warning)
    const once =
      warning.code !== 'scale-doubt' && ('room' in warning || 'text' in warning)
        ? key
        : warning.code
    if (seen.has(once)) return false
    seen.add(once)
    return true
  })
}

export interface PlacedRoom {
  name: string
  labelledArea: number | null
  points: readonly Point[]
}

interface Labelled {
  name: string
  labelled: number
  /** m² at the draft's scale. */
  drawn: number
}

function labelledOf(rooms: readonly PlacedRoom[]): Labelled[] {
  return rooms.flatMap((room) =>
    room.labelledArea !== null && room.labelledArea > 0
      ? [
          {
            name: room.name,
            labelled: room.labelledArea,
            drawn: polygonArea(room.points) / 1e6,
          },
        ]
      : [],
  )
}

const oneDecimal = (value: number) => Math.round(value * 10) / 10

/**
 * The scale checked against the labelled areas (two or more), else each labelled room against
 * its label. When the scale is off, every room is off with it: only the scale is named then.
 */
export function areaWarnings(
  rooms: readonly PlacedRoom[],
  scaleKnown: boolean,
  used: ScaleSource | null = null,
): DraftWarning[] {
  if (!scaleKnown) return []
  const labelled = labelledOf(rooms)
  if (labelled.length >= 2) {
    const drawn = labelled.reduce((sum, room) => sum + room.drawn, 0)
    const written = labelled.reduce((sum, room) => sum + room.labelled, 0)
    const ratio = Math.sqrt(drawn / written)
    if (Math.abs(ratio - 1) > SCALE_TOLERANCE)
      return [
        {
          code: 'scale-mismatch',
          percent: Math.round((ratio - 1) * 100),
          used,
          labelled: oneDecimal(written),
          drawn: oneDecimal(drawn),
        },
      ]
  }
  return labelled
    .filter((room) => Math.abs(room.drawn / room.labelled - 1) > AREA_TOLERANCE)
    .map((room) => ({
      code: 'area-mismatch',
      room: room.name,
      labelled: room.labelled,
      drawn: oneDecimal(room.drawn),
    }))
}

/**
 * What disagrees on the sheet: the reading furthest from the scale used (when it is 5% or more
 * off), and by that reading (unless it is the areas themselves) the labelled room furthest from
 * its label. Null when the model did not doubt the scale and no reading disagrees, or when the
 * scale is not known at all (`no-scale` says that).
 */
export function scaleDoubt(
  draft: Draft,
  rooms: readonly PlacedRoom[],
  scaleKnown: boolean,
  mmPerPixel: number,
): ScaleDoubt | null {
  if (!scaleKnown) return null
  const said = draft.warnings.some((w) => w.code === 'scale-doubt')
  const used = draft.scale.source === 'none' ? null : draft.scale.source
  const furthest = draft.scale.readings
    .filter((r) => Number.isFinite(r.mmPerPixel) && r.mmPerPixel > 0)
    .map((r) => ({
      source: r.source,
      mmPerPixel: r.mmPerPixel,
      percent: Math.round((r.mmPerPixel / mmPerPixel - 1) * 100),
    }))
    .sort((a, b) => Math.abs(b.percent) - Math.abs(a.percent))
    .at(0)
  const other =
    furthest && Math.abs(furthest.percent) >= SCALE_TOLERANCE * 100
      ? furthest
      : null
  if (!said && !other) return null
  let room: ScaleDoubt['room'] = null
  if (other && other.source !== 'area') {
    const k = (other.mmPerPixel / mmPerPixel) ** 2
    const off = (r: { byScale: number; labelled: number }) =>
      Math.abs(r.byScale / r.labelled - 1)
    const worst = labelledOf(rooms)
      .map((r) => ({ ...r, byScale: r.drawn * k }))
      .sort((a, b) => off(b) - off(a))
      .at(0)
    if (worst && off(worst) > AREA_TOLERANCE)
      room = {
        name: worst.name,
        labelled: worst.labelled,
        byScale: oneDecimal(worst.byScale),
        source: other.source,
      }
  }
  return {
    code: 'scale-doubt',
    used,
    other: other ? { source: other.source, percent: other.percent } : null,
    room,
  }
}
