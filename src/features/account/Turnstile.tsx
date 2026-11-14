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
    script.onerror = () => resolve(null)
    document.head.append(script)
  })
  return loading
}

export interface TurnstileHandle {
  /** The current proof that a person is at the form; null when there is none (yet). */
  token: () => string | null
  /** Asks for a new proof: each one is good for a single request. */
  reset: () => void
}

/**
 * Cloudflare's check that a person, not a script, is at the form. Usually invisible work of a
 * second; sometimes a checkbox. The form sends the proof with what it submits, and the server
 * checks it (see `forwardToAuth`).
 */
export function Turnstile(props: { ref: Ref<TurnstileHandle> }) {
  const elementRef = useRef<HTMLDivElement>(null)
  const tokenRef = useRef<string | null>(null)
  const widgetRef = useRef<{ api: TurnstileApi; id: string } | null>(null)

  useImperativeHandle(props.ref, () => ({
    token: () => tokenRef.current,
    reset: () => {
      tokenRef.current = null
      const widget = widgetRef.current
      if (widget) widget.api.reset(widget.id)
    },
  }))

  useEffect(() => {
    let isGone = false
    void loadTurnstile().then((api) => {
      const element = elementRef.current
      if (isGone || !api || !element) return
      const forget = () => (tokenRef.current = null)
      const id = api.render(element, {
        sitekey: SITE_KEY,
        size: 'flexible',
        callback: (token) => (tokenRef.current = token),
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
