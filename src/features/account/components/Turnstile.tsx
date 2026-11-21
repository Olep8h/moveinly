import { useImperativeHandle } from 'react'
import { useTurnstile } from '../useTurnstile'
import type { Ref } from 'react'
import type { TurnstileHandle } from '../useTurnstile'

/**
 * Cloudflare's check that a person, not a script, is at the form. Usually invisible work of a
 * second; sometimes a checkbox. The form sends the proof with what it submits, and the server
 * checks it (see `forwardToAuth`).
 */
export function Turnstile(props: { ref: Ref<TurnstileHandle> }) {
  const { elementRef, take } = useTurnstile()
  useImperativeHandle(props.ref, () => ({ take }))
  return <div ref={elementRef} data-testid="turnstile" />
}
