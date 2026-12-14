// From the model's draft to a plan the editor opens: rooms squared and their shared walls closed
// to one thickness, exterior walls as thick as drawn, doors and windows in their walls, and what
// the person should check. The plan lies over the picture it was read from: plan millimetres are
// the picture's pixels times `mmPerPixel`, from its top-left corner. Pure: no model, no server.
import { createEmptyPlan, createId } from '../plan/factory'
import { parsePlan } from '../plan/migrations'
import { isSimplePolygon, polygonArea } from '../geometry/polygon'
import { roundPoint } from '../geometry/vec'
import { overlapShare } from './overlap'
import { roomName } from './names'
import { placeOpenings } from './placeOpenings'
import { contourOf, squareContours, tidyContour } from './squaring'
import { closeGaps } from './walls'
import { areaWarnings, modelWarnings, scaleDoubt } from './warnings'
import type { PlacedDoor } from './placeOpenings'
import type { EdgeRole } from './walls'
import type { DraftWarning } from './warnings'
import type { Draft, DraftRoom } from './schema'
import type { PlanDocument, Room } from '../plan/schema'
import type { Point } from '../geometry/vec'

/** The scale of a draft that has none: the person calibrates before using the plan. */
export const UNSCALED_MM_PER_PIXEL = 10
/** A sheet this wide or high (mm) at the draft's scale is a flat or a house; beyond it the scale is wrong. */
const SHEET_MM = { min: 2000, max: 200_000 }
/** Rooms may overlap by this share of the smaller one; more, and the smaller is left out. */
const OVERLAP_TOLERANCE = 0.05
/** How far (share of the sheet) an opening may be drawn from its wall's band. */
const OPENING_REACH = 0.02

export type FromDraftResult =
  | { status: 'not-a-plan' }
  | { status: 'no-rooms'; warnings: DraftWarning[] }
  | {
      status: 'ok'
      plan: PlanDocument
      /** The picture's scale under the plan (underlay at 0, 0). */
      mmPerPixel: number
      /** False when the draft had no usable scale: the person sets it before using the plan. */
      scaleKnown: boolean
      warnings: DraftWarning[]
      /** The plan's doors, each with its place in the draft (`turnDoors`). */
      doors: PlacedDoor[]
    }

interface Candidate {
  source: DraftRoom
  points: Point[]
  roles: EdgeRole[]
  /** Each exterior edge's thickness (mm); null for the others. */
  thicknesses: Array<number | null>
}

function scaleOf(draft: Draft, picture: { width: number; height: number }) {
  const given = draft.scale.mmPerPixel
  const side = Math.max(picture.width, picture.height)
  const plausible =
    given !== null &&
    Number.isFinite(given) &&
    given > 0 &&
    side * given >= SHEET_MM.min &&
    side * given <= SHEET_MM.max
  return plausible
    ? { mmPerPixel: given, known: true }
    : { mmPerPixel: UNSCALED_MM_PER_PIXEL, known: false }
}

/** Squares the rooms and closes their walls; a room that does not survive a step keeps the step before. */
function shapeRooms(
  rooms: ReadonlyArray<{ source: DraftRoom; points: Point[] }>,
  outline: Point[] | null,
): { candidates: Candidate[]; partition: number; exterior: number } {
  const { classes, rooms: rings } = squareContours(rooms.map((r) => r.points))
  const squared = rings.map((ring) => (ring ? contourOf(ring, classes) : null))
  const usable = rooms.flatMap((room, i) => {
    const ring = rings[i]
    return ring && squared[i]
      ? [{ index: i, kind: room.source.kind, edges: ring }]
      : []
  })
  const walls = closeGaps(usable, classes, outline)
  const candidates: Candidate[] = rooms.map((room, i) => {
    const at = usable.findIndex((entry) => entry.index === i)
    const outdoor = room.source.kind !== 'room'
    if (at < 0)
      return {
        source: room.source,
        points: room.points,
        roles: room.points.map((): EdgeRole =>
          outdoor ? 'railing' : 'partition',
        ),
        thicknesses: room.points.map(() => null),
      }
    const closed = contourOf(walls.rooms[at], classes)
    return {
      source: room.source,
      points: closed ?? squared[i] ?? room.points,
      roles: walls.roles[at],
      thicknesses: walls.thicknesses[at],
    }
  })
  return { candidates, partition: walls.partition, exterior: walls.exterior }
}

function roomOf(candidate: Candidate, exterior: number): Room {
  return {
    id: createId(),
    name: roomName(candidate.source.name),
    kind: candidate.source.kind,
    points: candidate.points.map((point, i) => {
      const role = candidate.roles[i]
      return {
        id: createId(),
        ...roundPoint(point),
        ...(role === 'exterior'
          ? { wallThickness: candidate.thicknesses[i] ?? exterior }
          : {}),
        ...(role === 'railing' ? { boundary: 'railing' as const } : {}),
      }
    }),
  }
}

/**
 * What a door's `opensInto` names, as a plan room's id: `outside`, a draft room's id, else a room's
 * name when only one room has it. Null when it names no room that was placed.
 */
function planRoomIds(
  draft: Draft,
  placed: ReadonlyArray<{ room: Room; source: DraftRoom }>,
): (named: string) => string | null {
  return (named) => {
    const wanted = named.trim()
    if (wanted.toLowerCase() === 'outside') return 'outside'
    const byId = draft.rooms.filter((r) => r.id !== null && r.id === wanted)
    const byName = draft.rooms.filter((r) =>
      [r.name.trim(), roomName(r.name)].some(
        (name) => name.toLowerCase() === wanted.toLowerCase(),
      ),
    )
    const source =
      byId.length === 1 ? byId[0] : byName.length === 1 ? byName[0] : null
    return placed.find((entry) => entry.source === source)?.room.id ?? null
  }
}

export function fromDraft(
  draft: Draft,
  picture: { width: number; height: number },
): FromDraftResult {
  if (draft.kind === 'not-a-plan') return { status: 'not-a-plan' }
  const warnings = modelWarnings(draft)
  const { mmPerPixel, known } = scaleOf(draft, picture)
  if (!known) warnings.push({ code: 'no-scale' })
  const toMm = (p: Point) => ({ x: p.x * mmPerPixel, y: p.y * mmPerPixel })
  const straight = Math.max(2, mmPerPixel / 2)

  const leftOut: string[] = []
  const drawn = draft.rooms.flatMap((source) => {
    const points = tidyContour(source.contour.map(toMm), straight)
    if (points.length >= 3 && polygonArea(points) > 0)
      return [{ source, points }]
    leftOut.push(roomName(source.name))
    return []
  })
  const outline = draft.outline
    ? tidyContour(draft.outline.map(toMm), straight)
    : null
  const { candidates, partition, exterior } = shapeRooms(drawn, outline)

  // Largest first: a room that lies on one already placed is the one left out.
  const placed: Room[] = []
  const placedSources: DraftRoom[] = []
  for (const candidate of [...candidates].sort(
    (a, b) => polygonArea(b.points) - polygonArea(a.points),
  )) {
    const room = roomOf(candidate, exterior)
    const clear =
      isSimplePolygon(room.points) &&
      placed.every(
        (other) => overlapShare(room.points, other.points) <= OVERLAP_TOLERANCE,
      )
    if (clear) {
      placed.push(room)
      placedSources.push(candidate.source)
    } else leftOut.push(roomName(candidate.source.name))
  }
  // Back in the draft's order, which is the sheet's reading order.
  const order = (source: DraftRoom) => draft.rooms.indexOf(source)
  const rooms = placed
    .map((room, i) => ({ room, source: placedSources[i] }))
    .sort((a, b) => order(a.source) - order(b.source))

  for (const name of leftOut)
    warnings.push({ code: 'room-left-out', room: name })
  if (rooms.length === 0) return { status: 'no-rooms', warnings }

  const plan: PlanDocument = {
    ...createEmptyPlan(),
    wallThickness: partition,
    rooms: rooms.map((entry) => entry.room),
  }
  const thickest = Math.max(
    exterior,
    ...candidates.flatMap((c) =>
      c.thicknesses.filter((t): t is number => t !== null),
    ),
  )
  const reach =
    thickest / 2 +
    OPENING_REACH * Math.max(picture.width, picture.height) * mmPerPixel
  const roomIdOf = planRoomIds(draft, rooms)
  const {
    openings,
    leftOut: openingsLeftOut,
    doors,
  } = placeOpenings(
    plan,
    draft.openings.map((o) => ({
      type: o.type,
      from: toMm(o.from),
      to: toMm(o.to),
      opensInto: o.opensInto === null ? null : roomIdOf(o.opensInto),
      hingeEnd: o.hingeEnd,
      leaves: o.leaves,
    })),
    reach,
    known,
  )
  plan.openings = openings
  if (openingsLeftOut > 0)
    warnings.push({ code: 'openings-left-out', count: openingsLeftOut })
  const directionsGuessed = doors.filter((door) => door.guessed).length
  if (directionsGuessed > 0)
    warnings.push({ code: 'door-direction', count: directionsGuessed })

  const labelled = rooms.map(({ room, source }) => ({
    name: room.name,
    labelledArea: source.labelledArea,
    points: room.points,
  }))
  const used = draft.scale.source === 'none' ? null : draft.scale.source
  const areas = areaWarnings(labelled, known, used)
  const doubt = scaleDoubt(draft, labelled, known, mmPerPixel)
  // Our sum of the areas names the same disagreement better, unless a reading other than the
  // areas says more.
  const keepDoubt =
    doubt !== null &&
    ((doubt.other !== null && doubt.other.source !== 'area') ||
      !areas.some((warning) => warning.code === 'scale-mismatch'))
  const said = warnings.findIndex((warning) => warning.code === 'scale-doubt')
  if (said >= 0) warnings.splice(said, 1, ...(keepDoubt ? [doubt] : []))
  else if (keepDoubt) warnings.push(doubt)
  warnings.push(...areas)
  return {
    status: 'ok',
    plan: parsePlan(plan),
    mmPerPixel,
    scaleKnown: known,
    warnings,
    doors,
  }
}
