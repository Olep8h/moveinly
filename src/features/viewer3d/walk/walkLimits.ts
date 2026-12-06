import { LOOK_AHEAD, MAX_LOOK } from './walkCamera'

/** The model looked at from outside; going in or out; or walking inside. */
export type WalkMode = 'model' | 'entering' | 'walking' | 'leaving'

/** The limits of the orbit controls the model has outside the walk. */
export interface ModelLimits {
  minDistance: number
  maxDistance: number
  maxPolarAngle: number
}

/** The controls' limits in each mode: while gliding in or out nothing may clamp the camera. */
export function limitsOf(mode: WalkMode, model: ModelLimits) {
  if (mode === 'model')
    return {
      ...model,
      minPolarAngle: 0,
      enableZoom: true,
      enablePan: true,
      enableDamping: true,
    }
  if (mode === 'walking')
    return {
      minDistance: LOOK_AHEAD,
      maxDistance: LOOK_AHEAD,
      minPolarAngle: Math.PI / 2 - MAX_LOOK,
      maxPolarAngle: Math.PI / 2 + MAX_LOOK,
      enableZoom: false,
      enablePan: false,
      enableDamping: false,
    }
  return {
    minDistance: LOOK_AHEAD / 2,
    maxDistance: model.maxDistance,
    minPolarAngle: 0,
    maxPolarAngle: Math.PI,
    enableZoom: false,
    enablePan: false,
    enableDamping: false,
  }
}

/** The daylight on the floor is part of the walk only (owner, 2026-12-06); shadows stay in the model too. */
export function showsDaylight(mode: WalkMode): boolean {
  return mode !== 'model'
}
