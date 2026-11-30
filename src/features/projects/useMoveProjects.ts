import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { browserStorage } from './browserStorage'
import { accountSync } from './cloud/accountSync'
import { createDexieSyncStateStore } from './cloud/dexieSyncStateStore'
import { SYNC_QUERY_KEY } from './cloud/useAccountSync'
import { markMoveAsked, wasMoveAsked } from './moveAsked'
import { moveIntoAccount } from './moveProjects'
import { projectsOfNobody } from './ownedRepository'
import { PROJECTS_QUERY_KEY } from './useProjectsScreen'
import type { SessionUser } from '#/features/account/session'

const NOBODYS_QUERY_KEY = ['projects-of-nobody'] as const

/** `sessionStorage`, or null where it is blocked. */
function sessionStorageOrNull(): Storage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

/**
 * The question whether projects of nobody in this browser move into the signed-in account: asked
 * once per browser session, of any account that signs in while such projects are here. Nothing
 * moves without the person's "Move". Browser only.
 */
export function useMoveProjects(user: SessionUser | null) {
  const queryClient = useQueryClient()
  const [isAsked, setIsAsked] = useState(() => {
    const storage = sessionStorageOrNull()
    return storage ? wasMoveAsked(storage) : false
  })
  const [isBusy, setIsBusy] = useState(false)
  /** Ids the person unticked: all are ticked at first. */
  const [unticked, setUnticked] = useState<ReadonlySet<string>>(new Set())

  const nobodys = useQuery({
    queryKey: NOBODYS_QUERY_KEY,
    enabled: user !== null && !isAsked,
    queryFn: () => {
      const { repository, database } = browserStorage()
      return projectsOfNobody(repository, createDexieSyncStateStore(database))
    },
    staleTime: 0,
    gcTime: 0,
    retry: false,
  })
  const projects = nobodys.data ?? []

  const close = () => {
    const storage = sessionStorageOrNull()
    if (storage) markMoveAsked(storage)
    setIsAsked(true)
  }

  return {
    projects,
    /** When they were read: how long ago each changed is told from it. */
    readAt: nobodys.dataUpdatedAt,
    isOpen: user !== null && !isAsked && projects.length > 0,
    /** Answered, or nothing to ask: what waits for the answer (opening the editor) can go on. */
    isSettled:
      user !== null &&
      (isAsked ||
        nobodys.isError ||
        (nobodys.isSuccess && projects.length === 0)),
    isBusy,
    isTicked: (id: string) => !unticked.has(id),
    toggle: (id: string) =>
      setUnticked((before) => {
        const after = new Set(before)
        if (!after.delete(id)) after.add(id)
        return after
      }),
    move: async (ids: ReadonlyArray<string>) => {
      if (!user || isBusy) return
      setIsBusy(true)
      try {
        const { database } = browserStorage()
        await moveIntoAccount(
          {
            states: createDexieSyncStateStore(database),
            sync: accountSync(user.id),
          },
          ids,
          user.id,
        )
      } catch {
        // Not claimed: they stay nobody's, and the question comes back in the next session.
      } finally {
        setIsBusy(false)
        close()
        void queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY })
        void queryClient.invalidateQueries({ queryKey: SYNC_QUERY_KEY })
      }
    },
    notNow: close,
  }
}

export type MoveProjects = ReturnType<typeof useMoveProjects>
