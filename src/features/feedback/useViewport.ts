import { useSyncExternalStore } from 'react'

export interface Viewport {
  width: number
  height: number
  dpr: number
}

/** "width height dpr": a string, so an unchanged window gives the same snapshot. */
const snapshot = () =>
  `${window.innerWidth} ${window.innerHeight} ${window.devicePixelRatio}`

function subscribe(onChange: () => void) {
  window.addEventListener('resize', onChange)
  return () => window.removeEventListener('resize', onChange)
}

/** The window's size and pixel ratio as they are now; null on the server. */
export function useViewport(): Viewport | null {
  const value = useSyncExternalStore(subscribe, snapshot, () => null)
  if (value === null) return null
  const [width, height, dpr] = value.split(' ').map(Number)
  return { width, height, dpr }
}
