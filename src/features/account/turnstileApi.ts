// Cloudflare Turnstile as the page sees it: the script, loaded once, and the few calls used.

/** The public key of the app's Turnstile widget (Cloudflare). Not a secret: the secret stays on the server. */
export const TURNSTILE_SITE_KEY = '0x4AAAAAAGBTQfs2gucEmrjq'
const SCRIPT_URL =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

export interface TurnstileApi {
  render: (
    element: HTMLElement,
    options: {
      sitekey: string
      callback: (token: string) => void
      'expired-callback': () => void
      'error-callback': () => void
      size?: 'flexible' | 'normal' | 'compact'
    },
  ) => string
  reset: (widgetId: string) => void
  remove: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

let loading: Promise<TurnstileApi | null> | null = null

/** Loads Cloudflare's script once. Resolves to null when it cannot be loaded (blocked, offline). */
export function loadTurnstile(): Promise<TurnstileApi | null> {
  loading ??= new Promise((resolve) => {
    if (window.turnstile) return resolve(window.turnstile)
    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.async = true
    script.onload = () => resolve(window.turnstile ?? null)
    script.onerror = () => {
      // Not remembered: the next form that needs it tries again (the network may be back).
      loading = null
      script.remove()
      resolve(null)
    }
    document.head.append(script)
  })
  return loading
}
