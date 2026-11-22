import {
  clampOpeningOffset,
  createId,
  createOpening,
  findOpeningHostAt,
  inwardSwing,
  isLeafBlocked,
  isOpeningSpanFree,
  locateOnHost,
  openingHostLine,
  takenSpans,
} from '#/domain'
import {
  MAX_OPENING_WIDTH_MM,
  MIN_OPENING_HEIGHT_MM,
  MIN_OPENING_WIDTH_MM,
} from './constants'
import {
  keptSelection,
  openingPlacement,
  selected,
  updateOpening,
} from './planEdits'
import type { Opening } from '#/domain'
import type { GetState, OpeningsSlice, SetState } from './types'

/** Wall left between an opening and its copy. */
const COPY_GAP_MM = 100
/** Step of the search for a free place for an opening placed from the keyboard. */
const FREE_SPOT_STEP_MM = 50

export function createOpeningsSlice(
  set: SetState,
  get: GetState,
): OpeningsSlice {
  return {
    draftOpening: null,

    hoverOpening: (point, toleranceMm) =>
      set((state) => {
        const { tool } = state
        const draftOpening =
          point !== null && (tool === 'door' || tool === 'window')
            ? openingPlacement(state.plan, tool, point, toleranceMm)
            : null
        return draftOpening === null && state.draftOpening === null
          ? state
          : { draftOpening }
      }),

    placeOpening: (point, toleranceMm, findFreeSpot = false) => {
      const { tool, plan } = get()
      if (tool !== 'door' && tool !== 'window') return null
      let placement = openingPlacement(plan, tool, point, toleranceMm)
      const line = placement && openingHostLine(plan, placement.host)
      if (placement && line && !placement.isFree && findFreeSpot) {
        // Look to both sides of the wanted place, nearest first.
        const { host, width, offset: wanted } = placement
        const last = Math.floor(line.length - width)
        for (
          let reach = FREE_SPOT_STEP_MM;
          !placement.isFree && reach <= last + FREE_SPOT_STEP_MM;
          reach += FREE_SPOT_STEP_MM
        ) {
          for (const candidate of [wanted - reach, wanted + reach]) {
            const offset = Math.min(last, Math.max(0, candidate))
            if (isOpeningSpanFree(plan, host, offset, width)) {
              placement = { ...placement, offset, isFree: true }
              break
            }
          }
        }
      }
      if (!placement?.isFree || !line) {
        // From the keyboard there is no preview to show that the wall has no room.
        if (findFreeSpot) set({ notice: 'no-room-for-opening' })
        return null
      }

      const opening = createOpening(
        tool,
        placement.host,
        placement.offset,
        line,
      )
      set((state) => ({
        plan: { ...state.plan, openings: [...state.plan.openings, opening] },
        ...selected({ kind: 'opening', id: opening.id }),
        tool: 'select',
        draftOpening: null,
      }))
      // Not added when the wall is locked: then there is no opening to name.
      return get().plan.openings.includes(opening) ? opening.id : null
    },

    dragOpening: (openingId, point, grabAlong, toleranceMm) =>
      set((state) => {
        const { plan } = state
        const opening = plan.openings.find((entry) => entry.id === openingId)
        if (!opening) return state
        // Its own wall wins a tie, so the opening does not hop between two rooms sharing a wall.
        const own = locateOnHost(plan, opening.host, point)
        const other = findOpeningHostAt(plan, point, toleranceMm)
        const target =
          own && (!other || own.distance <= other.distance) ? own : other
        if (!target) return state

        const offset = clampOpeningOffset(
          target.line.length,
          opening.width,
          target.along - grabAlong,
        )
        if (
          offset === null ||
          !isOpeningSpanFree(
            plan,
            target.host,
            offset,
            opening.width,
            opening.id,
          )
        )
          return state

        let moved: Opening = { ...opening, host: target.host, offset }
        if (moved.type === 'door' && own && target !== own) {
          // On another wall the door keeps opening into (or out of) the room.
          const wasInward = moved.swing === inwardSwing(own.line)
          const inward = inwardSwing(target.line)
          const outward = inward === 'left' ? 'right' : 'left'
          moved = { ...moved, swing: wasInward ? inward : outward }
        }
        return { plan: updateOpening(plan, openingId, () => moved) }
      }),

    nudgeOpening: (openingId, deltaMm) =>
      set((state) => {
        const { plan } = state
        const opening = plan.openings.find((entry) => entry.id === openingId)
        const line = opening && openingHostLine(plan, opening.host)
        if (!opening || !line) return state
        const offset = clampOpeningOffset(
          line.length,
          opening.width,
          opening.offset + deltaMm,
        )
        if (
          offset === null ||
          !isOpeningSpanFree(
            plan,
            opening.host,
            offset,
            opening.width,
            opening.id,
          )
        )
          return state
        return {
          plan: updateOpening(plan, openingId, (current) => ({
            ...current,
            offset,
          })),
        }
      }),

    setOpeningOffset: (openingId, offsetMm) =>
      get().setOpeningSize(openingId, {}, offsetMm),

    setOpeningSize: (openingId, size, offsetMm) => {
      const { plan } = get()
      const opening = plan.openings.find((entry) => entry.id === openingId)
      const line = opening && openingHostLine(plan, opening.host)
      if (!opening || !line) return false

      const next = { ...opening, ...size }
      const sizes = [next.width, next.height, next.sillHeight]
      if (
        !sizes.every(Number.isInteger) ||
        next.width < MIN_OPENING_WIDTH_MM ||
        next.width > MAX_OPENING_WIDTH_MM ||
        next.height < MIN_OPENING_HEIGHT_MM ||
        next.sillHeight < 0 ||
        next.sillHeight + next.height > plan.ceilingHeight
      )
        return false

      // A typed position must fit as it is; a wider opening may slide back from the end of the wall.
      const offset =
        offsetMm === undefined
          ? clampOpeningOffset(line.length, next.width, next.offset)
          : offsetMm
      if (
        offset === null ||
        !Number.isInteger(offset) ||
        offset < 0 ||
        offset + next.width > line.length ||
        !isOpeningSpanFree(plan, next.host, offset, next.width, next.id)
      )
        return false

      set({
        plan: updateOpening(plan, openingId, () => ({ ...next, offset })),
      })
      return true
    },

    resizeOpening: (openingId, end, alongMm) =>
      set((state) => {
        const { plan } = state
        const opening = plan.openings.find((entry) => entry.id === openingId)
        const line = opening && openingHostLine(plan, opening.host)
        if (!opening || !line || !Number.isFinite(alongMm)) return state
        // What else is in this wall, also from the room on its other side.
        const taken = takenSpans(plan, opening.host, opening.id)

        const near = opening.offset
        const far = opening.offset + opening.width
        let offset = near
        let width = opening.width
        if (end === 'end') {
          const limit = Math.min(
            Math.floor(line.length),
            near + MAX_OPENING_WIDTH_MM,
            ...taken
              .filter(([from]) => from >= far - 0.5)
              .map(([from]) => Math.floor(from)),
          )
          width =
            Math.max(
              near + MIN_OPENING_WIDTH_MM,
              Math.min(limit, Math.round(alongMm)),
            ) - near
        } else {
          const limit = Math.max(
            0,
            far - MAX_OPENING_WIDTH_MM,
            ...taken
              .filter(([, to]) => to <= near + 0.5)
              .map(([, to]) => Math.ceil(to)),
          )
          offset = Math.min(
            far - MIN_OPENING_WIDTH_MM,
            Math.max(limit, Math.round(alongMm)),
          )
          width = far - offset
        }
        if (
          offset < 0 ||
          offset + width > line.length ||
          !isOpeningSpanFree(plan, opening.host, offset, width, opening.id)
        )
          return state
        return {
          plan: updateOpening(plan, openingId, (current) => ({
            ...current,
            offset,
            width,
          })),
        }
      }),

    duplicateOpening: (openingId) => {
      const { plan } = get()
      const opening = plan.openings.find((entry) => entry.id === openingId)
      const line = opening && openingHostLine(plan, opening.host)
      if (!opening || !line) return null
      const { host, width } = opening
      const last = Math.floor(line.length - width)
      const isFree = (offset: number) =>
        offset >= 0 &&
        offset <= last &&
        isOpeningSpanFree(plan, host, offset, width)

      // A hand's width after it or before it; failing that, the free place nearest to it:
      // right against something that is already in the wall, or at an end of the wall.
      const step = width + COPY_GAP_MM
      const against = takenSpans(plan, host).flatMap(([from, to]) => [
        Math.ceil(to),
        Math.floor(from) - width,
      ])
      const offset =
        [opening.offset + step, opening.offset - step].find(isFree) ??
        [...against, 0, last]
          .filter(isFree)
          .sort(
            (a, b) =>
              Math.abs(a - opening.offset) - Math.abs(b - opening.offset),
          )
          .at(0)
      if (offset === undefined) {
        set({ notice: 'no-room-for-copy' })
        return null
      }

      // A copy is a new thing: it does not take the lock of the original.
      const { locked: _lock, ...loose } = opening
      const copy: Opening = { ...loose, id: createId(), offset }
      set((state) => ({
        plan: { ...state.plan, openings: [...state.plan.openings, copy] },
        ...selected({ kind: 'opening', id: copy.id }),
      }))
      return get().plan.openings.includes(copy) ? copy.id : null
    },

    flipDoor: (openingId, what) =>
      set((state) => ({
        plan: updateOpening(state.plan, openingId, (opening) => {
          if (opening.type !== 'door') return opening
          // A pocket door has no side it opens to: there is nothing to flip.
          if (what === 'swing' && opening.operation === 'pocket') return opening
          return what === 'hinge'
            ? {
                ...opening,
                hinge: opening.hinge === 'start' ? 'end' : 'start',
              }
            : {
                ...opening,
                swing: opening.swing === 'left' ? 'right' : 'left',
              }
        }),
      })),

    setDoorKind: (openingId, kind) =>
      set((state) => {
        const { plan } = state
        const line = plan.openings
          .filter((entry) => entry.id === openingId)
          .map((entry) => openingHostLine(plan, entry.host))
          .at(0)
        return {
          plan: updateOpening(plan, openingId, (opening): Opening => {
            if (opening.type === 'window') return opening
            const { id, host, offset, width, height, sillHeight } = opening
            const base = { id, host, offset, width, height, sillHeight }
            if (kind === 'passage') return { ...base, type: 'passage' }
            if (opening.type === 'door') return { ...opening, operation: kind }
            // A passage gets a door: hinged at its start, opening into the room.
            return {
              ...base,
              type: 'door',
              hinge: 'start',
              swing: line ? inwardSwing(line) : 'left',
              operation: kind,
            }
          }),
        }
      }),

    isDoorLeafBlocked: (openingId) => {
      const { plan } = get()
      const opening = plan.openings.find((entry) => entry.id === openingId)
      return opening !== undefined && isLeafBlocked(plan, opening)
    },

    deleteOpening: (openingId) =>
      set((state) => {
        const plan = {
          ...state.plan,
          openings: state.plan.openings.filter(
            (opening) => opening.id !== openingId,
          ),
        }
        return { plan, ...keptSelection(plan, state.selection) }
      }),
  }
}
