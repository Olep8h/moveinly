import {
  calibrateUnderlay,
  placeUnderlay,
  planBounds,
  pointsEqual,
  roundPoint,
  underlayBounds,
} from '#/domain'
import { EMPTY_CALIBRATION } from './constants'
import type { Underlay } from '#/domain'
import { fittedViewport } from './viewSlice'
import type {
  AddImageResult,
  StoredImage,
  UnderlayImageStore,
} from '../underlay/imageStore'
import type { GetState, SetState, UnderlaySlice } from './types'

/** A newly added plan image fills this share of the view. */
const UNDERLAY_VIEW_SHARE = 0.8
/** Size given to a plan image added before the canvas has been laid out, in millimetres. */
const UNDERLAY_FALLBACK_SIZE_MM = 10_000
const MIN_UNDERLAY_OPACITY = 0.1
/** A plan image narrower than half a metre or wider than 500 m is a mistake, not a floor plan. */
const MIN_UNDERLAY_WIDTH_MM = 500
const MAX_UNDERLAY_WIDTH_MM = 500_000

function isUsableWidth(widthMm: number): boolean {
  return widthMm >= MIN_UNDERLAY_WIDTH_MM && widthMm <= MAX_UNDERLAY_WIDTH_MM
}

export function createUnderlaySlice(
  set: SetState,
  get: GetState,
  images: UnderlayImageStore,
): UnderlaySlice {
  /** Bumped by every add and remove, so a slow add can tell it has been overtaken. */
  let underlayRequest = 0

  /** Applies a change to the plan image, if there is one. */
  const updateUnderlay = (update: (underlay: Underlay) => Underlay) =>
    set((state) => {
      const { underlay } = state.plan
      return underlay
        ? { plan: { ...state.plan, underlay: update(underlay) } }
        : state
    })

  return {
    underlayImage: null,
    underlayError: null,
    calibration: null,

    addUnderlayFile: async (file) => {
      const request = ++underlayRequest
      let result: AddImageResult
      try {
        result = await images.add(file)
      } catch {
        // The storage itself failed (no room left, private browsing): say so.
        result = { ok: false, reason: 'not-stored' }
      }
      // A newer add or a remove happened while this file was loading: this one lost.
      if (request !== underlayRequest) {
        if (result.ok) await images.remove(result.image.id)
        return false
      }
      if (!result.ok) {
        set({ underlayError: result.reason })
        return false
      }

      const previous = get().underlayImage
      set((state) => {
        const size = state.canvasSize
        const { scale } = state.viewport
        const centre = size
          ? {
              x: (size.width / 2 - state.viewport.offsetX) / scale,
              y: (size.height / 2 - state.viewport.offsetY) / scale,
            }
          : { x: 0, y: 0 }
        const placed = placeUnderlay({
          imageId: result.image.id,
          image: result.image,
          centre,
          maxWidthMm: size
            ? (size.width / scale) * UNDERLAY_VIEW_SHARE
            : UNDERLAY_FALLBACK_SIZE_MM,
          maxHeightMm: size
            ? (size.height / scale) * UNDERLAY_VIEW_SHARE
            : UNDERLAY_FALLBACK_SIZE_MM,
        })
        // A replacement keeps how the user likes to see the image.
        const opacity = state.plan.underlay?.opacity ?? placed.opacity
        return {
          plan: { ...state.plan, underlay: { ...placed, opacity } },
          underlayImage: result.image,
          underlayError: null,
          calibration: state.tool === 'calibrate' ? EMPTY_CALIBRATION : null,
        }
      })
      if (previous) await images.remove(previous.id)
      return true
    },

    removeUnderlay: async () => {
      // Also cancels an add that is still loading.
      underlayRequest += 1
      const image = get().underlayImage
      set((state) => {
        const { underlay: _removed, ...plan } = state.plan
        return {
          plan,
          underlayImage: null,
          underlayError: null,
          calibration: null,
          tool: state.tool === 'calibrate' ? 'select' : state.tool,
        }
      })
      if (image) await images.remove(image.id)
    },

    setUnderlayOpacity: (opacity) => {
      if (!Number.isFinite(opacity)) return
      updateUnderlay((underlay) => ({
        ...underlay,
        opacity: Math.min(1, Math.max(MIN_UNDERLAY_OPACITY, opacity)),
      }))
    },

    setUnderlayLocked: (locked) =>
      updateUnderlay((underlay) => ({ ...underlay, locked })),

    moveUnderlay: (delta) =>
      updateUnderlay((underlay) => {
        if (underlay.locked) return underlay
        const moved = roundPoint({
          x: underlay.x + delta.x,
          y: underlay.y + delta.y,
        })
        return { ...underlay, ...moved }
      }),

    addCalibrationPoint: (point) =>
      set((state) => {
        const { calibration } = state
        if (!calibration) return state
        // The first click, or a third one that starts the measurement over.
        if (calibration.a === null || calibration.b !== null) {
          return { calibration: { a: point, b: null, cursor: point } }
        }
        if (pointsEqual(calibration.a, point)) return state
        return { calibration: { ...calibration, b: point, cursor: point } }
      }),

    setCalibrationCursor: (point) =>
      set((state) =>
        state.calibration
          ? { calibration: { ...state.calibration, cursor: point } }
          : state,
      ),

    applyCalibration: (realLengthMm) => {
      const { calibration, plan, underlayImage } = get()
      if (!plan.underlay || !underlayImage || !calibration?.a || !calibration.b)
        return false
      const underlay = calibrateUnderlay(
        plan.underlay,
        calibration.a,
        calibration.b,
        realLengthMm,
      )
      // A slip (two marks almost on top of each other) must not blow the image up beyond use.
      if (
        !underlay ||
        !isUsableWidth(underlayImage.width * underlay.mmPerPixel)
      )
        return false
      set({ plan: { ...plan, underlay }, calibration: null, tool: 'select' })
      return true
    },

    setUnderlayWidth: (widthMm) => {
      const { plan, underlayImage } = get()
      if (!plan.underlay || !underlayImage || !isUsableWidth(widthMm))
        return false
      const bounds = underlayBounds(plan.underlay, underlayImage)
      const mmPerPixel = widthMm / underlayImage.width
      // Scale around the centre, so the image stays where the user is looking.
      const centre = {
        x: bounds.x + bounds.width / 2,
        y: bounds.y + bounds.height / 2,
      }
      const topLeft = roundPoint({
        x: centre.x - widthMm / 2,
        y: centre.y - (underlayImage.height * mmPerPixel) / 2,
      })
      set({
        plan: {
          ...plan,
          underlay: {
            ...plan.underlay,
            ...topLeft,
            mmPerPixel,
            locked: true,
          },
        },
      })
      return true
    },

    loadUnderlayImage: async () => {
      const { underlay } = get().plan
      if (!underlay) return
      let image: StoredImage | null
      try {
        image = await images.get(underlay.imageId)
      } catch {
        // The browser's storage did not answer: the image is kept on the plan, and said to be unread.
        set((state) =>
          state.plan.underlay?.imageId === underlay.imageId
            ? { underlayError: 'not-loaded' }
            : state,
        )
        return
      }
      set((state) => {
        // The plan may have changed while the image was being read.
        if (state.plan.underlay?.imageId !== underlay.imageId) return state
        if (image) {
          return {
            underlayImage: image,
            underlayError: null,
            // A plan that is only an image so far opened on empty space: show the image.
            ...(planBounds(state.plan) === null
              ? {
                  viewport: fittedViewport(
                    state.plan,
                    state.canvasSize,
                    image,
                    state.selection !== null,
                  ),
                }
              : {}),
          }
        }
        // The file is gone (site data cleared, or the plan came from elsewhere): no image to show,
        // and the person is told why the image left the plan.
        const { underlay: _missing, ...plan } = state.plan
        return { plan, underlayError: 'missing' }
      })
    },

    markUnderlayUnreadable: () => set({ underlayError: 'not-shown' }),
  }
}
