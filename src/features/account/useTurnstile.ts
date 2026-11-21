import { useEffect, useRef } from 'react'
import { TURNSTILE_SITE_KEY, loadTurnstile } from './turnstileApi'
import type { TurnstileApi } from './turnstileApi'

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
 * Runs Cloudflare's check in an element of the page and hands out its proofs. Returns the ref
 * for that element and `take`, which gives one proof per request.
 */
export function useTurnstile() {
  const elementRef = useRef<HTMLDivElement>(null)
  const tokenRef = useRef<string | null>(null)
  /** Those waiting for the next proof. */
  const waitingRef = useRef<Array<(token: string | null) => void>>([])
  /** True when the check cannot run at all (its script is blocked): nothing to wait for then. */
  const hasFailedRef = useRef(false)
  const widgetRef = useRef<{ api: TurnstileApi; id: string } | null>(null)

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
        sitekey: TURNSTILE_SITE_KEY,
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

  const take: TurnstileHandle['take'] = async () => {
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
  }

  return { elementRef, take }
}
