import {
  clampOpeningOffset,
  createOpening,
  findOpeningHostAt,
  inwardSwing,
  isOpeningSpanFree,
  locateOnHost,
  openingHostLine,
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
      return opening.id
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

    flipDoor: (openingId, what) =>
      set((state) => ({
        plan: updateOpening(state.plan, openingId, (opening) => {
          if (opening.type !== 'door') return opening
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
