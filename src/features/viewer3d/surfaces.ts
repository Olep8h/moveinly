// What a finish from the plan's scene (`SurfaceFinish`) means to the light: how rough and how
// metallic the surface is. Colour stays the scene's. Values are kept modest: the view is lit
// mostly by ambient light, which a very metallic surface does not take, so it would turn black.
import type { SurfaceFinish } from '#/domain'

export interface Surface {
  roughness: number
  metalness: number
}

export const SURFACES: Readonly<Record<SurfaceFinish, Surface>> = {
  /** As everything was before finishes: matt paint. */
  plain: { roughness: 0.9, metalness: 0 },
  wood: { roughness: 0.75, metalness: 0 },
  fabric: { roughness: 1, metalness: 0 },
  leather: { roughness: 0.55, metalness: 0 },
  metal: { roughness: 0.35, metalness: 0.4 },
  stone: { roughness: 0.65, metalness: 0 },
}
