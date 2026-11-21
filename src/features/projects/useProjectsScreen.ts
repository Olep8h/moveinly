import { useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { m } from '#/paraglide/messages'
import { browserStorage, requestPersistentStorage } from './browserStorage'
import { removeProjectSignedOut } from './cloud/accountSync'
import { useAccountSync } from './cloud/useAccountSync'
import { downloadProject, downloadRawProject } from './download'
import { importProjectFile } from './importProjectFile'
import { setImportNotice } from './importNotice'
import { createPendingSaves } from './pendingSave'
import { MAX_PROJECT_NAME_LENGTH } from './repository'
import type { SyncStatus } from './cloud/sync'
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
 * Everything the projects page does: the list, the account it is kept in step with, and the
 * actions on a project. Browser only (it reads IndexedDB).
 */
export function useProjectsScreen() {
  const { repository, images } = browserStorage()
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
    queryKey: PROJECTS_QUERY_KEY,
    queryFn: () => repository.list(),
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

  const isOtherAccount = account.view?.outcome === 'other-account'

  return {
    projects,
    isBusy,
    error,
    newButtonRef,
    renamingId,
    deleting,
    resolving,

    /** Signed in, while the projects in this browser belong to another account: the e-mail of who is signed in. */
    otherAccountEmail: isOtherAccount ? (account.user?.email ?? '') : null,
    isOffline: account.user !== null && account.view?.outcome === 'offline',
    /** Where a project stands with the account; null when signed out or not known yet. */
    syncStatusOf: (id: string): SyncStatus | null =>
      account.user && !isOtherAccount
        ? (account.view?.statuses[id] ?? null)
        : null,

    create: () =>
      run(async () => {
        const project = await repository.create({
          name: m.projects_default_name(),
        })
        requestPersistentStorage()
        await open(project.id)
      }),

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

    /** The projects here become projects of the account that is signed in now. */
    keepForThisAccount: () =>
      run(async () => {
        await account.sync?.detach()
        await account.syncNow()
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
        // With an account the deletion is told to the server too.
        if (account.sync) await account.sync.remove(id)
        else await removeProjectSignedOut(id)
        // Unsaved work put aside for the project goes with it.
        createPendingSaves(window.localStorage).clear(id)
        await refresh()
      }).then(() => newButtonRef.current?.focus())
    },

    askResolve: async (project: StoredProject) => {
      const conflict = await account.sync?.conflictOf(project.id)
      if (conflict) setResolving({ project, kind: conflict.kind })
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
