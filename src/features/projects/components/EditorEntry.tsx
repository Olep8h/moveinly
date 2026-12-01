import { useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { m } from '#/paraglide/messages'
import { requestPersistentStorage } from '../browserStorage'
import { useMoveProjects } from '../useMoveProjects'
import { useOwnedStorage } from '../useOwnedStorage'
import { MoveProjectsDialog } from './MoveProjectsDialog'
import { SignedOutWelcome } from './SignedOutWelcome'
import type { ProjectRepository } from '../repository'

/** One lookup per page load and account, also when React runs the effect twice in development. */
let entry: { ownerId: string; project: Promise<string> } | null = null

/**
 * The project "open the editor" leads to: the account's project changed last, or a first project
 * made on the spot.
 */
function findEntryProject(
  ownerId: string,
  repository: ProjectRepository,
): Promise<string> {
  if (entry?.ownerId !== ownerId)
    entry = {
      ownerId,
      project: (async () => {
        // The latest project that can be opened: one whose plan cannot be read is a dead end.
        const latest = (await repository.list()).find(
          (project) => project.plan !== null,
        )
        if (latest) return latest.id
        const created = await repository.create({
          name: m.projects_default_name(),
        })
        requestPersistentStorage()
        return created.id
      })(),
    }
  return entry.project
}

/**
 * `/editor`: goes straight to work. Signed in, a new account gets a first project without being
 * asked anything, a returning one gets back to the plan they changed last. Signed out, the welcome.
 */
export function EditorEntry() {
  const navigate = useNavigate()
  const storage = useOwnedStorage()
  const [hasFailed, setHasFailed] = useState(false)
  // Plain values for the effect: the storage object itself is new on every render.
  const ownerId = storage.state === 'ready' ? storage.user.id : null
  const repository = storage.state === 'ready' ? storage.repository : null
  // Projects made here without an account: asked about first, so that the latest of them can be
  // the one that opens (and no first project is made for someone who has some).
  const move = useMoveProjects(storage.state === 'ready' ? storage.user : null)
  const isMoveSettled = move.isSettled

  useEffect(() => {
    if (ownerId === null || repository === null || !isMoveSettled) return
    let isCurrent = true
    findEntryProject(ownerId, repository).then(
      (projectId) => {
        // The next visit to /editor looks again: by then another project may be the latest.
        entry = null
        if (isCurrent)
          void navigate({
            to: '/projects/$projectId',
            params: { projectId },
            replace: true,
          })
      },
      () => {
        entry = null
        if (isCurrent) setHasFailed(true)
      },
    )
    return () => {
      isCurrent = false
    }
  }, [navigate, ownerId, repository, isMoveSettled])

  if (storage.state === 'signed-out') return <SignedOutWelcome />
  return (
    <main className="flex min-h-dvh items-center justify-center px-6">
      <p
        role={hasFailed ? 'alert' : 'status'}
        className="text-muted-foreground text-center text-pretty"
      >
        {hasFailed ? m.projects_storage_error() : m.projects_loading()}
      </p>
      <MoveProjectsDialog move={move} />
    </main>
  )
}
