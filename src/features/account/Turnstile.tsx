import { useEffect, useImperativeHandle, useRef } from 'react'
import type { Ref } from 'react'

/** The public key of the app's Turnstile widget (Cloudflare). Not a secret: the secret stays on the server. */
const SITE_KEY = '0x4AAAAAAGBTQfs2gucEmrjq'
const SCRIPT_URL =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

interface TurnstileApi {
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
function loadTurnstile(): Promise<TurnstileApi | null> {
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

/** How long a form waits for the check to finish before it sends without a proof (and is told why it failed). */
const TOKEN_WAIT_MS = 8000

export interface TurnstileHandle {
  /**
   * The proof that a person is at the form, for one request: it is used up by being taken.
   * Waits a few seconds when the check has not finished; null when there is still none.
   */
  take: () => Promise<string | null>
}

/**
 * Cloudflare's check that a person, not a script, is at the form. Usually invisible work of a
 * second; sometimes a checkbox. The form sends the proof with what it submits, and the server
 * checks it (see `forwardToAuth`).
 */
export function Turnstile(props: { ref: Ref<TurnstileHandle> }) {
  const elementRef = useRef<HTMLDivElement>(null)
  const tokenRef = useRef<string | null>(null)
  /** Those waiting for the next proof. */
  const waitingRef = useRef<Array<(token: string | null) => void>>([])
  /** True when the check cannot run at all (its script is blocked): nothing to wait for then. */
  const hasFailedRef = useRef(false)
  const widgetRef = useRef<{ api: TurnstileApi; id: string } | null>(null)

  useImperativeHandle(props.ref, () => ({
    take: async () => {
      if (hasFailedRef.current) return null
      const token =
        tokenRef.current ??
        (await new Promise<string | null>((resolve) => {
          waitingRef.current.push(resolve)
          setTimeout(() => resolve(null), TOKEN_WAIT_MS)
        }))
      // Each proof is good for a single request: the next one is asked for at once.
      tokenRef.current = null
      const widget = widgetRef.current
      if (widget) widget.api.reset(widget.id)
      return token
    },
  }))

  useEffect(() => {
    let isGone = false
    void loadTurnstile().then((api) => {
      const element = elementRef.current
      if (isGone) return
      if (!api || !element) {
        hasFailedRef.current = true
        for (const waiting of waitingRef.current.splice(0)) waiting(null)
        return
      }
      const forget = () => (tokenRef.current = null)
      const id = api.render(element, {
        sitekey: SITE_KEY,
        size: 'flexible',
        callback: (token) => {
          const waiting = waitingRef.current.shift()
          if (waiting) waiting(token)
          else tokenRef.current = token
        },
        'expired-callback': forget,
        'error-callback': forget,
      })
      widgetRef.current = { api, id }
    })
    return () => {
      isGone = true
      const widget = widgetRef.current
      widgetRef.current = null
      if (widget) widget.api.remove(widget.id)
    }
  }, [])

  return <div ref={elementRef} data-testid="turnstile" />
}
