import { useEffect, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ErrorState } from '#/components/states/ErrorState'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { requestPersistentStorage } from '../browserStorage'
import { takeInAccount } from '../cloud/accountSync'
import { AccountUnreachableError, knownProjects } from '../knownProjects'
import { useMoveProjects } from '../useMoveProjects'
import { useOwnedStorage } from '../useOwnedStorage'
import { SessionUnknown } from '#/features/account/components/SessionUnknown'
import { EditorSkeleton } from './EditorSkeleton'
import { MoveProjectsDialog } from './MoveProjectsDialog'
import { SignedOutWelcome } from './SignedOutWelcome'
import type { ProjectRepository } from '../repository'

/** One lookup per page load and account, also when React runs the effect twice in development. */
let entry: { ownerId: string; project: Promise<string> } | null = null

/**
 * The project "open the editor" leads to: the account's project changed last, or a first project
 * made on the spot, only once the account is known to have none (never while its projects are
 * on their way, nor when it cannot be asked: that rejects with `AccountUnreachableError`).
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
        const projects = await knownProjects(repository, () =>
          takeInAccount(ownerId),
        )
        const latest = projects.find((project) => project.plan !== null)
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
  const [failure, setFailure] = useState<'storage' | 'account' | null>(null)
  /** Goes up with "Try again": the lookup runs once more. */
  const [attempt, setAttempt] = useState(0)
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
      (error: unknown) => {
        entry = null
        if (isCurrent)
          setFailure(
            error instanceof AccountUnreachableError ? 'account' : 'storage',
          )
      },
    )
    return () => {
      isCurrent = false
    }
  }, [navigate, ownerId, repository, isMoveSettled, attempt])

  if (storage.state === 'signed-out') return <SignedOutWelcome />
  if (storage.state === 'unknown')
    return (
      <main className="flex min-h-dvh items-center justify-center px-6">
        <SessionUnknown align="center" className="max-w-md" />
      </main>
    )
  return (
    <main>
      {failure === null ? (
        <EditorSkeleton />
      ) : (
        <div className="flex min-h-dvh items-center justify-center px-6">
          <ErrorState
            align="center"
            className="max-w-md"
            message={
              failure === 'account'
                ? m.projects_account_unreachable()
                : m.projects_storage_error()
            }
            onRetry={() => {
              setFailure(null)
              setAttempt((count) => count + 1)
            }}
          >
            <Button asChild variant="ghost" size="sm">
              <Link to="/projects">{m.projects_back()}</Link>
            </Button>
          </ErrorState>
        </div>
      )}
      <MoveProjectsDialog move={move} />
    </main>
  )
}
