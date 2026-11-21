import { useEffect, useState } from 'react'
import { projectLockName } from './cloud/accountSync'

/** How long the project's lock may stay taken before this tab says the project is open elsewhere. */
const LOCK_NOTICE_DELAY_MS = 400

/**
 * Two tabs on one project would overwrite each other: the editor holds a lock on its project
 * while it is open. Returns true while another tab holds it, until that tab lets go.
 */
export function useProjectLock(projectId: string): boolean {
  const [isOpenElsewhere, setIsOpenElsewhere] = useState(false)

  useEffect(() => {
    if (!('locks' in navigator)) return
    const closing = new AbortController()
    const lockName = projectLockName(projectId)
    /** Holds the lock until this editor closes. */
    const hold = () =>
      new Promise<void>((resolve) => {
        if (closing.signal.aborted) return resolve()
        closing.signal.addEventListener('abort', () => resolve())
      })

    void (async () => {
      const isFree = await navigator.locks.request(
        lockName,
        { ifAvailable: true },
        async (lock) => {
          if (lock) await hold()
          return lock !== null
        },
      )
      if (isFree || closing.signal.aborted) return
      // Taken. It may be a moment before an editor that has just closed lets go, so the notice
      // waits; then this tab queues for the lock and drops the notice when it gets it.
      const notice = setTimeout(
        () => setIsOpenElsewhere(true),
        LOCK_NOTICE_DELAY_MS,
      )
      try {
        await navigator.locks.request(
          lockName,
          { signal: closing.signal },
          async () => {
            clearTimeout(notice)
            setIsOpenElsewhere(false)
            await hold()
          },
        )
      } finally {
        clearTimeout(notice)
      }
    })().catch(() => {
      // Aborted while waiting for the lock: this editor closed.
    })
    return () => closing.abort()
  }, [projectId])

  return isOpenElsewhere
}
