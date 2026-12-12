import { useSyncExternalStore } from 'react'
import { PHONE_LAYOUT_QUERY } from './phoneLayout'

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(PHONE_LAYOUT_QUERY)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

const isPhone = () => window.matchMedia(PHONE_LAYOUT_QUERY).matches

/**
 * Whether the project screen is laid out for a phone (`isPhoneLayout`), following the window as it
 * turns or is resized. Asked once, by `EditorScreen`; everything under it reads `useIsPhoneLayout`.
 * False on the server: the editor's own parts render in the browser only.
 */
export function usePhoneLayout(): boolean {
  return useSyncExternalStore(subscribe, isPhone, () => false)
}
