import { useState } from 'react'
import type { AuthFailure } from './session'

/**
 * One request to the auth service at a time, and how the last one ended: what every step of
 * signing in needs. `run` does nothing while another request is on its way.
 */
export function useAuthAction() {
  const [isBusy, setIsBusy] = useState(false)
  const [failure, setFailure] = useState<AuthFailure | null>(null)

  /** Runs a request. Resolves to its failure (also shown through `failure`), or null when it worked or did not run. */
  const run = async (
    request: () => Promise<AuthFailure | null>,
  ): Promise<{ ran: false } | { ran: true; failure: AuthFailure | null }> => {
    if (isBusy) return { ran: false }
    setIsBusy(true)
    setFailure(null)
    const result = await request()
    setIsBusy(false)
    return { ran: true, failure: result }
  }

  return { isBusy, failure, setFailure, run }
}
