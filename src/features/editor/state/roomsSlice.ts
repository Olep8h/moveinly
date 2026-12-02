import {
  createId,
  createPolygonRoom,
  createRectRoom,
  edgesAgainstOtherRooms,
  isSimplePolygon,
  mergeRooms,
  moveRoomEdge,
  pointsEqual,
  reconcileOpenings,
  roomBudgetSchema,
  roundPoint,
  setEdgeLength,
  signedArea,
  translatePoints,
} from '#/domain'
import { rectFromCorners } from '../canvas/roomView'
import {
  MAX_EDGE_LENGTH_MM,
  MIN_EDGE_LENGTH_MM,
  MIN_ROOM_SIDE_MM,
} from './constants'
import {
  isFinitePoint,
  isOnPlan,
  isRoomEdgeHost,
  keptSelection,
  selected,
  updateRoom,
  withPoints,
} from './planEdits'
import type { EdgeBoundary, Opening, RoomPoint } from '#/domain'
import type { GetState, RoomsSlice, SetState } from './types'

const MAX_ROOM_NAME_LENGTH = 80

export function createRoomsSlice(
  set: SetState,
  get: GetState,
  /** Rooms already on the plan that is being opened: new ones are numbered after them. */
  existingRooms = 0,
): RoomsSlice {
  return {
    roomsCreated: existingRooms,
    draftRect: null,
    draftPolygon: null,

    addDraftPolygonPoint: (point) =>
      set((state) => {
        const next = roundPoint(point)
        const points = state.draftPolygon?.points ?? []
        // A corner cannot sit on another one (a double click, or a click on the first corner too early).
        if (points.some((existing) => pointsEqual(existing, next))) return state
        return {
          draftPolygon: {
            points: [...points, next],
            cursor: next,
            isInvalid: false,
          },
        }
      }),

    setDraftPolygonCursor: (point) =>
      set((state) =>
        state.draftPolygon
          ? { draftPolygon: { ...state.draftPolygon, cursor: point } }
          : state,
      ),

    removeLastDraftPolygonPoint: () =>
      set((state) => {
        if (!state.draftPolygon) return state
        const points = state.draftPolygon.points.slice(0, -1)
        return {
          draftPolygon:
            points.length === 0
              ? null
              : { ...state.draftPolygon, points, isInvalid: false },
        }
      }),

    finishDraftPolygon: (name) => {
      const draft = get().draftPolygon
      if (!draft || draft.points.length < 3) return null
      if (!isSimplePolygon(draft.points)) {
        set({ draftPolygon: { ...draft, isInvalid: true } })
        return null
      }

      const room = createPolygonRoom({ points: draft.points, name })
      set((state) => ({
        plan: { ...state.plan, rooms: [...state.plan.rooms, room] },
        ...selected({ kind: 'room', id: room.id }),
        roomsCreated: state.roomsCreated + 1,
        tool: 'select',
        draftPolygon: null,
      }))
      return room.id
    },

    setDraftRect: (draftRect) => set({ draftRect }),

    addRectRoom: (a, b, name) => {
      const rect = rectFromCorners(a, b)
      if (rect.width < MIN_ROOM_SIDE_MM || rect.depth < MIN_ROOM_SIDE_MM)
        return null

      const room = createRectRoom({ ...rect, name })
      set((state) => ({
        plan: { ...state.plan, rooms: [...state.plan.rooms, room] },
        ...selected({ kind: 'room', id: room.id }),
        roomsCreated: state.roomsCreated + 1,
        tool: 'select',
        draftRect: null,
      }))
      return room.id
    },

    moveRoom: (roomId, delta) =>
      set((state) => ({
        plan: updateRoom(state.plan, roomId, (room) =>
          isFinitePoint(delta) &&
          translatePoints(room.points, delta).every(isOnPlan)
            ? { ...room, points: translatePoints(room.points, delta) }
            : room,
        ),
      })),

    renameRoom: (roomId, name) =>
      set((state) => ({
        plan: updateRoom(state.plan, roomId, (room) => ({
          ...room,
          name: name.trim().slice(0, MAX_ROOM_NAME_LENGTH),
        })),
      })),

    setRoomBudget: (roomId, budget) => {
      if (!get().plan.rooms.some((room) => room.id === roomId)) return false
      if (budget !== null && !roomBudgetSchema.safeParse(budget).success)
        return false
      set((state) => ({
        plan: updateRoom(state.plan, roomId, (room) => {
          if (budget === null) {
            const { budget: _cleared, ...rest } = room
            return rest
          }
          return { ...room, budget: { ...budget } }
        }),
      }))
      return true
    },

    highlightedEdge: null,
    highlightEdge: (highlightedEdge) => set({ highlightedEdge }),

    hoveredWall: null,
    hoverWall: (edge) => {
      const current = get().hoveredWall
      // Called on every move of the pointer: nothing is set while it stays on the same wall.
      if (
        current?.roomId === edge?.roomId &&
        current?.pointId === edge?.pointId
      )
        return
      set({ hoveredWall: edge })
    },

    setRoomKind: (roomId, kind) =>
      set((state) => ({
        plan: updateRoom(state.plan, roomId, (room) => {
          if (room.kind === kind) return room
          const hasOpening = (pointId: string) =>
            state.plan.openings.some((opening) =>
              isRoomEdgeHost(opening.host, roomId, pointId),
            )
          // What the sides become: a room is walled all round. A room turned into a balcony or
          // terrace is fenced (sides with a door stay walls); a loggia, a recess in the building,
          // keeps its walls. Between outdoor kinds the sides stay as the user set them.
          // A side that lies against another room's wall is left open, so that the wall is not
          // drawn twice: for a balcony that is the side at the house.
          const atHouse = edgesAgainstOtherRooms(state.plan, roomId)
          const boundaryFor = (point: RoomPoint): EdgeBoundary | undefined => {
            if (kind === 'room') return undefined
            if (room.kind !== 'room') return point.boundary
            if (hasOpening(point.id)) return undefined
            if (atHouse.has(point.id)) return 'none'
            return kind === 'loggia' ? point.boundary : 'railing'
          }
          return {
            ...room,
            kind,
            points: room.points.map((point) => {
              const { boundary: _was, ...rest } = point
              const boundary = boundaryFor(point)
              return boundary === undefined || boundary === 'wall'
                ? rest
                : { ...rest, boundary }
            }),
          }
        }),
      })),

    setEdgeBoundary: (roomId, pointId, boundary) => {
      const { plan } = get()
      const room = plan.rooms.find((candidate) => candidate.id === roomId)
      if (!room?.points.some((point) => point.id === pointId)) return false
      const hasOpening = plan.openings.some((opening) =>
        isRoomEdgeHost(opening.host, roomId, pointId),
      )
      if (boundary !== 'wall' && hasOpening) {
        set({ notice: 'side-has-opening' })
        return false
      }
      set({
        plan: updateRoom(plan, roomId, (current) => ({
          ...current,
          points: current.points.map((point) => {
            if (point.id !== pointId) return point
            const { boundary: _was, ...rest } = point
            // A wall is the default: nothing is stored for it.
            return boundary === 'wall' ? rest : { ...rest, boundary }
          }),
        })),
      })
      return true
    },

    deleteRoom: (roomId) =>
      set((state) => {
        const plan = {
          ...state.plan,
          rooms: state.plan.rooms.filter((room) => room.id !== roomId),
          // Openings hosted on the room's edges go with it.
          openings: state.plan.openings.filter(
            (opening) =>
              !(
                opening.host.kind === 'roomEdge' &&
                opening.host.roomId === roomId
              ),
          ),
        }
        return { plan, ...keptSelection(plan, state.selection) }
      }),

    moveRoomEdge: (roomId, pointId, delta) =>
      set((state) => {
        if (!isFinitePoint(delta)) return state
        const moved = moveRoomEdge(state.plan, roomId, pointId, delta)
        if (!moved || moved === state.plan) return state
        if (!moved.rooms.every((room) => room.points.every(isOnPlan)))
          return state
        // The walls must stay long enough for their doors and windows.
        const fitted = reconcileOpenings(moved, state.plan)
        return fitted ? { plan: fitted } : state
      }),

    mergeRooms: (roomId, pointId, otherRoomId) => {
      const merged = mergeRooms(get().plan, roomId, pointId, otherRoomId)
      if (!merged) return false
      set({
        plan: merged.plan,
        ...selected({ kind: 'room', id: merged.roomId }),
      })
      // Refused when one of the rooms, or something in their walls, is locked.
      return get().plan === merged.plan
    },

    setRoomEdgeLength: (roomId, pointId, lengthMm) => {
      if (!(lengthMm >= MIN_EDGE_LENGTH_MM && lengthMm <= MAX_EDGE_LENGTH_MM))
        return false
      const { plan } = get()
      const room = plan.rooms.find((candidate) => candidate.id === roomId)
      const edgeIndex =
        room?.points.findIndex((point) => point.id === pointId) ?? -1
      if (!room || edgeIndex === -1) return false

      const points = setEdgeLength(room.points, edgeIndex, lengthMm)
      const isUnchanged = points.every((point, index) =>
        pointsEqual(point, room.points[index]),
      )
      if (isUnchanged) return true
      // The new length must leave a valid room (it can make walls cross on a shaped room).
      if (!isSimplePolygon(points)) return false
      // The walls must stay long enough for their doors and windows.
      const fitted = reconcileOpenings(
        updateRoom(plan, roomId, (current) => ({ ...current, points })),
        plan,
      )
      if (!fitted) return false

      set({ plan: fitted })
      return true
    },

    moveRoomPoint: (roomId, pointId, position) =>
      set((state) => {
        if (!isFinitePoint(position)) return state
        const target = roundPoint(position)
        const plan = updateRoom(state.plan, roomId, (room) => {
          const point = room.points.find(
            (candidate) => candidate.id === pointId,
          )
          if (!point || pointsEqual(point, target)) return room
          const points = room.points.map((candidate) =>
            candidate === point ? { ...candidate, ...target } : candidate,
          )
          // A corner dragged across the opposite wall turns the room inside out:
          // its walls, and the doors in them, would end up facing the wrong way.
          const isFlipped =
            Math.sign(signedArea(points)) !== Math.sign(signedArea(room.points))
          return isFlipped ? room : withPoints(room, points)
        })
        if (plan === state.plan) return state
        // A corner cannot be dragged so far that a wall is shorter than its door or window.
        const fitted = reconcileOpenings(plan, state.plan)
        return fitted ? { plan: fitted } : state
      }),

    insertRoomPoint: (roomId, pointId) => {
      const { plan } = get()
      const room = plan.rooms.find((candidate) => candidate.id === roomId)
      const index =
        room?.points.findIndex((point) => point.id === pointId) ?? -1
      if (!room || index === -1) return null

      const start = room.points[index]
      const end = room.points[(index + 1) % room.points.length]
      const middle = roundPoint({
        x: (start.x + end.x) / 2,
        y: (start.y + end.y) / 2,
      })
      const inserted = {
        id: createId(),
        ...middle,
        // Both halves are the same wall: as thick, and of the same kind (a wall, a railing, nothing).
        ...(start.wallThickness === undefined
          ? {}
          : { wallThickness: start.wallThickness }),
        ...(start.boundary === undefined ? {} : { boundary: start.boundary }),
      }
      // The edge is split in two: its openings stay where they are, on whichever half they are in.
      const firstHalf = Math.hypot(middle.x - start.x, middle.y - start.y)
      const openings: Opening[] = []
      for (const opening of plan.openings) {
        if (!isRoomEdgeHost(opening.host, roomId, pointId)) {
          openings.push(opening)
        } else if (opening.offset + opening.width <= firstHalf) {
          openings.push(opening)
        } else if (opening.offset >= firstHalf) {
          openings.push({
            ...opening,
            host: { kind: 'roomEdge', roomId, pointId: inserted.id },
            offset: Math.round(opening.offset - firstHalf),
          })
        } else {
          // A corner cannot go in the middle of a door or window.
          set({ notice: 'opening-in-the-way' })
          return null
        }
      }

      const fitted = reconcileOpenings({
        ...updateRoom(plan, roomId, (current) => ({
          ...current,
          points: [
            ...current.points.slice(0, index + 1),
            inserted,
            ...current.points.slice(index + 1),
          ],
        })),
        openings,
      })
      if (!fitted) return null
      set({ plan: fitted })
      return inserted.id
    },

    removeRoomPoint: (roomId, pointId) =>
      set((state) => {
        const room = state.plan.rooms.find(
          (candidate) => candidate.id === roomId,
        )
        const index =
          room?.points.findIndex((point) => point.id === pointId) ?? -1
        if (!room || index === -1 || room.points.length <= 3) return state

        const count = room.points.length
        const removed = room.points[index]
        const previous = room.points[(index + count - 1) % count]
        const next = room.points[(index + 1) % count]
        const reshaped = withPoints(
          room,
          room.points.filter((point) => point.id !== pointId),
        )
        if (reshaped === room) return state

        // On a straight wall the two edges become one and keep their openings.
        // "Straight" allows the millimetre by which a rounded midpoint misses a diagonal.
        const before = {
          x: removed.x - previous.x,
          y: removed.y - previous.y,
        }
        const span = { x: next.x - previous.x, y: next.y - previous.y }
        const spanLength = Math.hypot(span.x, span.y)
        const isStraight =
          spanLength > 0 &&
          Math.abs(before.x * span.y - before.y * span.x) / spanLength <= 1 &&
          before.x * span.x + before.y * span.y > 0 &&
          Math.hypot(before.x, before.y) < spanLength
        const meetsOpening = state.plan.openings.some(
          (opening) =>
            isRoomEdgeHost(opening.host, roomId, pointId) ||
            isRoomEdgeHost(opening.host, roomId, previous.id),
        )
        // A real corner cannot go while a wall that meets in it has a door or window:
        // the opening would be left without its wall.
        // The same goes for a straight run of two different sides (a wall and a railing):
        // joined, the door would end up in the railing.
        const isSameKind =
          (previous.boundary ?? 'wall') === (removed.boundary ?? 'wall')
        if ((!isStraight || !isSameKind) && meetsOpening)
          return { notice: 'corner-has-opening' as const }

        const shift = Math.hypot(before.x, before.y)
        const openings = state.plan.openings.map((opening): Opening =>
          isRoomEdgeHost(opening.host, roomId, pointId)
            ? {
                ...opening,
                host: { kind: 'roomEdge', roomId, pointId: previous.id },
                offset: Math.round(opening.offset + shift),
              }
            : opening,
        )

        const plan = reconcileOpenings({
          ...updateRoom(state.plan, roomId, () => reshaped),
          openings,
        })
        // Refused when a remaining wall would be too short for its opening.
        if (!plan) return state
        return { plan, ...keptSelection(plan, state.selection) }
      }),
  }
}
