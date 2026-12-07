import { useEffect, useState } from 'react'
import { isOffline } from './flow'
import { startPolling } from './pollLoop'
import type { Dispatch } from 'react'
import type { FlowEvent, FlowState } from './flow'
import type { planDraftsOf } from './remote'

/** How often a running reading is asked about (S2: every 1.5 s). */
export const POLL_MS = 1500

/**
 * Follows a running reading: asks how it stands every 1.5 s, and keeps asking when the connection
 * is lost (at once when the browser is back online, or when the person says "Try again"). The
 * time so far counts up every second. Browser only.
 */
export function useReadingPoll(
  state: FlowState,
  dispatch: Dispatch<FlowEvent>,
  remote: ReturnType<typeof planDraftsOf>,
) {
  const id = state.step === 'reading' ? state.id : null
  const [now, setNow] = useState(() => Date.now())
  const [nudge, setNudge] = useState(0)

  useEffect(() => {
    if (id === null) return
    const poll = startPolling({
      ask: () => remote.status(id),
      every: POLL_MS,
      onStatus: (status) => dispatch({ type: 'polled', status }),
      onMiss: () => dispatch({ type: 'poll-missed' }),
    })
    // Back online: ask at once, in the same chain.
    window.addEventListener('online', poll.now)
    return () => {
      poll.stop()
      window.removeEventListener('online', poll.now)
    }
    // `remote` is made per render; only the reading and a nudge start the asking again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, nudge, dispatch])

  const isWaiting = state.step === 'reading' || state.step === 'sending'
  useEffect(() => {
    if (!isWaiting) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [isWaiting])

  return {
    elapsedMs:
      state.step === 'reading' || state.step === 'sending'
        ? now - state.startedAt
        : 0,
    isOffline: isOffline(state),
    /** Asks again at once (after the connection was lost). */
    retryNow: () => setNudge((n) => n + 1),
  }
}
