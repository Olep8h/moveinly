import { useEffect, useRef } from 'react'
import { useNavigate } from '@tanstack/react-router'
import type { SessionUser } from './session'

/** Once someone is signed in, goes on to `next` (a path already checked by `safeNextPath`), once. */
export function useReturnAfterSignIn(
  user: SessionUser | null,
  next: string | null,
) {
  const navigate = useNavigate()
  const hasGone = useRef(false)
  useEffect(() => {
    if (user === null || next === null || hasGone.current) return
    hasGone.current = true
    void navigate({ href: next, replace: true })
  }, [user, next, navigate])
}
