import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { requestPersistentStorage } from '#/features/projects/browserStorage'
import { ensureAccountKnown } from '#/features/projects/cloud/accountSync'
import {
  AccountUnreachableError,
  knownProjects,
} from '#/features/projects/knownProjects'
import { useOwnedStorage } from '#/features/projects/useOwnedStorage'
import { useMarkChoseFromCatalogue } from '#/features/projects/useMarkChoseFromCatalogue'
import { PROJECTS_QUERY_KEY } from '#/features/projects/useProjectsScreen'
import { m } from '#/paraglide/messages'
import { handOffProduct } from './placeOnPlan'
import type { HandedOffCard } from './placeOnPlan'

/**
 * "Put on a plan": the signed-in account's projects (known: see `knownProjects`), and opening one (or a new
 * one) with the product handed to its editor, which places it. Browser only (it reads IndexedDB).
 */
export function useChooseProject(card: HandedOffCard | null) {
  const storage = useOwnedStorage()
  const ready = storage.state === 'ready' ? storage : null
  const navigate = useNavigate()
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const markChosen = useMarkChoseFromCatalogue()
  const projects = useQuery({
    queryKey: [...PROJECTS_QUERY_KEY, ready?.user.id ?? null],
    // "No projects" only once the account's own are known on this page: /catalog does not pull.
    queryFn: () =>
      ready
        ? knownProjects(ready.repository, () =>
            ensureAccountKnown(ready.user.id),
          )
        : [],
    enabled: card !== null && ready !== null,
    // Editors change projects behind the query's back: always read again.
    staleTime: 0,
    gcTime: 0,
    retry: false,
  })

  const run = async (projectId: () => Promise<string>) => {
    if (card === null || isBusy) return
    setIsBusy(true)
    setError(null)
    try {
      const id = await projectId()
      handOffProduct(card, id)
      // "Choose one from the catalogue" in the getting-started list.
      markChosen()
      await navigate({ to: '/projects/$projectId', params: { projectId: id } })
    } catch {
      setError(m.catalog_choose_project_failed())
    } finally {
      setIsBusy(false)
    }
  }

  return {
    projects,
    /** The list could not be shown: the browser's storage failed, or the account could not be asked. */
    listFailure:
      projects.isError && !projects.isFetching
        ? projects.error instanceof AccountUnreachableError
          ? ('account' as const)
          : ('storage' as const)
        : null,
    retryList: () => void projects.refetch(),
    isBusy,
    error,
    open: (projectId: string) => run(() => Promise.resolve(projectId)),
    openNew: () =>
      run(async () => {
        if (!ready) throw new Error('not signed in')
        const project = await ready.repository.create({
          name: m.projects_default_name(),
        })
        requestPersistentStorage()
        return project.id
      }),
  }
}
