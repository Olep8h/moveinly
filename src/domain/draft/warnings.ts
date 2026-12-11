// What the person is told about a draft: the model's own warnings by code, and ours about the
// scale, the areas and what could not be placed. The app has a text for each code in en and cs;
// only `other` carries the model's own sentence.
import { polygonArea } from '../geometry/polygon'
import { roomName } from './names'
import type { Draft } from './schema'
import type { Point } from '../geometry/vec'

export type DraftWarning =
  | {
      code:
        'other-levels' | 'sketch' | 'curved-walls' | 'cut-off' | 'scale-doubt'
    }
  | { code: 'height-step'; room: string | null }
  | { code: 'other'; text: string }
  | { code: 'no-scale' }
  | { code: 'scale-mismatch'; percent: number }
  | { code: 'area-mismatch'; room: string; labelled: number; drawn: number }
  | { code: 'room-left-out'; room: string }
  | { code: 'openings-left-out'; count: number }
  /** Doors put in with the usual direction, because the draft did not say which way they open. */
  | { code: 'door-direction'; count: number }

/** A room's area may differ from its label by this share before it is a warning. */
const AREA_TOLERANCE = 0.1
/** The labelled areas may say the scale is off by this share before it is a warning. */
const SCALE_TOLERANCE = 0.05

/** The model's warnings, each once; a sketch and several levels are named even when it forgot. */
export function modelWarnings(draft: Draft): DraftWarning[] {
  const out: DraftWarning[] = draft.warnings.map((warning): DraftWarning => {
    if (warning.code === 'height-step')
      return {
        code: 'height-step',
        room: warning.room ? roomName(warning.room) || null : null,
      }
    if (warning.code === 'other')
      return { code: 'other', text: warning.text.trim() }
    return { code: warning.code }
  })
  if (draft.kind === 'sketch') out.push({ code: 'sketch' })
  if (draft.levelsOnSheet > 1) out.push({ code: 'other-levels' })
  const seen = new Set<string>()
  return out.filter((warning) => {
    if (warning.code === 'other' && warning.text === '') return false
    const key = JSON.stringify(warning)
    const once = 'room' in warning || 'text' in warning ? key : warning.code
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

/**
 * The scale checked against the labelled areas (two or more), else each labelled room against
 * its label. When the scale is off, every room is off with it: only the scale is named then.
 */
export function areaWarnings(
  rooms: readonly PlacedRoom[],
  scaleKnown: boolean,
): DraftWarning[] {
  const labelled = rooms.flatMap((room) =>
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
  if (scaleKnown && labelled.length >= 2) {
    const drawn = labelled.reduce((sum, room) => sum + room.drawn, 0)
    const written = labelled.reduce((sum, room) => sum + room.labelled, 0)
    const ratio = Math.sqrt(drawn / written)
    if (Math.abs(ratio - 1) > SCALE_TOLERANCE)
      return [
        { code: 'scale-mismatch', percent: Math.round((ratio - 1) * 100) },
      ]
  }
  if (!scaleKnown) return []
  return labelled
    .filter((room) => Math.abs(room.drawn / room.labelled - 1) > AREA_TOLERANCE)
    .map((room) => ({
      code: 'area-mismatch',
      room: room.name,
      labelled: room.labelled,
      drawn: Math.round(room.drawn * 10) / 10,
    }))
}
