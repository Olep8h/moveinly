import { useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { downloadPlanPdf } from '#/features/planPdf/planPdf'
import { m } from '#/paraglide/messages'
import { browserStorage, requestPersistentStorage } from './browserStorage'
import { takeInAccount } from './cloud/accountSync'
import { useAccountSync } from './cloud/useAccountSync'
import { downloadProject, downloadRawProject } from './download'
import { importProjectFile } from './importProjectFile'
import { AccountUnreachableError, knownProjects } from './knownProjects'
import { setImportNotice } from './importNotice'
import { createPendingSaves } from './pendingSave'
import { MAX_PROJECT_NAME_LENGTH } from './repository'
import type { SyncStatus } from './cloud/sync'
import type { ReadyStorage } from './ownedStorage'
import type { ProjectFileRejection } from './projectFile'
import type { StoredProject } from './repository'

/** Query key of the project list: invalidated after every change to it. */
export const PROJECTS_QUERY_KEY = ['projects'] as const

const IMPORT_ERROR: Record<ProjectFileRejection, () => string> = {
  'not-json': m.projects_import_error_format,
  'not-a-project': m.projects_import_error_format,
  'newer-version': m.projects_import_error_newer,
  'invalid-plan': m.projects_import_error_invalid,
  'too-large': m.projects_import_error_size,
}

/** A project whose conflict with the account is being settled, and what kind of conflict it is. */
export interface ResolvingConflict {
  project: StoredProject
  kind: 'changed' | 'deleted'
}

/**
 * Everything the projects page does: the signed-in account's projects in this browser, keeping
 * them in step with the account, and the actions on a project. Browser only (it reads IndexedDB).
 */
export function useProjectsScreen({ user, repository }: ReadyStorage) {
  const { images } = browserStorage()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<StoredProject | null>(null)
  const [resolving, setResolving] = useState<ResolvingConflict | null>(null)
  /** Gets the focus when the project it was on is gone. */
  const newButtonRef = useRef<HTMLButtonElement>(null)

  /**
   * Runs something that writes to storage: one at a time (a double click must not make two projects),
   * and with a message instead of silence when the browser refuses the write.
   */
  const run = async (action: () => Promise<unknown>) => {
    if (isBusy) return
    setIsBusy(true)
    setError(null)
    try {
      await action()
    } catch {
      setError(m.projects_action_failed())
    } finally {
      setIsBusy(false)
    }
  }

  const projects = useQuery({
    // Per account: another one signed in meanwhile has a list of its own.
    queryKey: [...PROJECTS_QUERY_KEY, user.id],
    // Never "no projects" before the account's own are known on this page.
    queryFn: () => knownProjects(repository, () => takeInAccount(user.id)),
    // The editor changes projects behind the query's back: always read again.
    staleTime: 0,
    gcTime: 0,
    retry: false,
  })
  const account = useAccountSync(() => {
    void queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY })
  })
  /** Reads the list again and, when signed in, sends what changed to the account. */
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY })
    if (account.sync) void account.syncNow()
  }

  const open = (id: string) =>
    navigate({ to: '/projects/$projectId', params: { projectId: id } })

  /** The list could not be shown: the browser's storage failed, or the account could not be asked. */
  const listFailure =
    projects.isError && !projects.isFetching
      ? projects.error instanceof AccountUnreachableError
        ? ('account' as const)
        : ('storage' as const)
      : null

  return {
    projects,
    listFailure,
    retryList: () => void projects.refetch(),
    isBusy,
    error,
    newButtonRef,
    renamingId,
    deleting,
    resolving,

    /** How the last sync fell short: the account out of reach, or only something not sent. */
    syncTrouble:
      account.user !== null && account.view && account.view.outcome !== 'done'
        ? account.view.outcome
        : null,
    /** Where a project stands with the account; null when not known yet. */
    syncStatusOf: (id: string): SyncStatus | null =>
      account.view?.statuses[id] ?? null,

    importFile: (file: File) =>
      run(async () => {
        const result = await importProjectFile(
          file,
          { repository, images },
          m.projects_default_name(),
        )
        if (!result.ok) {
          setError(IMPORT_ERROR[result.reason]())
          return
        }
        requestPersistentStorage()
        setImportNotice(result.project.id, result.removed)
        await open(result.project.id)
      }),

    startRename: (id: string) => setRenamingId(id),
    rename: (id: string, name: string) => {
      setRenamingId(null)
      return run(async () => {
        await repository.rename(id, name)
        await refresh()
      })
    },

    duplicate: (project: StoredProject) =>
      run(async () => {
        await repository.duplicate(
          project.id,
          m
            .projects_copy_name({ name: project.name })
            .slice(0, MAX_PROJECT_NAME_LENGTH),
        )
        await refresh()
      }),

    exportToFile: (project: StoredProject) => {
      if (project.plan) void downloadProject(project.name, project.plan, images)
    },

    exportToPdf: async (project: StoredProject) => {
      if (!project.plan) return
      setError(null)
      try {
        await downloadPlanPdf(project.name, project.plan)
      } catch {
        setError(m.plan_pdf_failed())
      }
    },

    /** What is stored for a project that cannot be opened, as it is. */
    downloadRaw: (id: string) =>
      run(async () => {
        const raw = await repository.getRaw(id)
        if (raw) downloadRawProject(raw.name, raw.plan)
      }),

    askDelete: (project: StoredProject) => setDeleting(project),
    cancelDelete: () => setDeleting(null),
    confirmDelete: () => {
      if (!deleting) return
      const { id } = deleting
      void run(async () => {
        // The deletion is told to the server too; without the sync it would come back from there.
        if (!account.sync) throw new Error('not signed in')
        await account.sync.remove(id)
        // Unsaved work put aside for the project goes with it.
        createPendingSaves(window.localStorage).clear(id)
        await refresh()
      }).then(() => newButtonRef.current?.focus())
    },

    askResolve: async (project: StoredProject) => {
      try {
        const conflict = await account.sync?.conflictOf(project.id)
        if (conflict) setResolving({ project, kind: conflict.kind })
      } catch {
        // Said, not swallowed: "Resolve" must not do nothing visible.
        setError(m.projects_action_failed())
      }
    },
    cancelResolve: () => setResolving(null),
    resolve: (choice: 'take-theirs' | 'keep-mine-as-copy') => {
      if (!resolving) return
      const { id } = resolving.project
      void run(async () => {
        const isDone = await account.sync?.resolve(id, choice)
        if (!isDone) throw new Error('not resolved')
        await refresh()
      })
    },
  }
}
