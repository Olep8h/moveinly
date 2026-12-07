import { useEffect, useState } from 'react'
import { isOffline } from './flow'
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
    let isCurrent = true
    let timer = 0
    const ask = async () => {
      try {
        const status = await remote.status(id)
        if (!isCurrent) return
        dispatch({ type: 'polled', status })
        if (status.state !== 'running') return
      } catch {
        if (!isCurrent) return
        dispatch({ type: 'poll-missed' })
      }
      timer = window.setTimeout(() => void ask(), POLL_MS)
    }
    void ask()
    const online = () => {
      window.clearTimeout(timer)
      void ask()
    }
    window.addEventListener('online', online)
    return () => {
      isCurrent = false
      window.clearTimeout(timer)
      window.removeEventListener('online', online)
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
