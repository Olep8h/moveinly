import { useSyncExternalStore } from 'react'

function subscribe(onChange: () => void): () => void {
  window.addEventListener('resize', onChange)
  return () => window.removeEventListener('resize', onChange)
}

/** The window's height in CSS pixels; null on the server and while the page hydrates. */
export function useViewportHeight(): number | null {
  return useSyncExternalStore(
    subscribe,
    () => window.innerHeight,
    () => null,
  )
}
