import { useNavigate } from '@tanstack/react-router'
import { ErrorState } from '#/components/states/ErrorState'
import { DraftWaitingNote } from '#/features/planFromPicture/components/DraftWaitingNote'
import { usePlanDrafts } from '#/features/planFromPicture/usePlanDrafts'
import { m } from '#/paraglide/messages'
import { useGettingStarted } from '../useGettingStarted'
import { useMoveProjects } from '../useMoveProjects'
import { useProjectsScreen } from '../useProjectsScreen'
import { DeleteProjectDialog } from './DeleteProjectDialog'
import { FirstProject } from './FirstProject'
import { GettingStarted } from './GettingStarted'
import { GettingStartedSkeleton } from './GettingStartedSkeleton'
import { MoveProjectsDialog } from './MoveProjectsDialog'
import { ProjectCard } from './ProjectCard'
import { ProjectCardsSkeleton } from './ProjectCardsSkeleton'
import { ProjectsToolbar } from './ProjectsToolbar'
import { ResolveConflictDialog } from './ResolveConflictDialog'
import type { ReadyStorage } from '../ownedStorage'

/** Puts the keyboard focus on a project's card: after its rename field is gone. */
function focusProject(id: string) {
  const card = `[data-project="${CSS.escape(id)}"]`
  document.querySelector<HTMLElement>(`${card} a, ${card} button`)?.focus()
}

/**
 * The signed-in account's projects in this browser: open, create, import, rename, duplicate,
 * export, delete. Browser only (it reads IndexedDB).
 */
export function ProjectsMain(props: { storage: ReadyStorage }) {
  const screen = useProjectsScreen(props.storage)
  const move = useMoveProjects(props.storage.user)
  const { projects } = screen
  const start = useGettingStarted(props.storage.user, projects.data)
  const drafts = usePlanDrafts(props.storage.user.id)
  const navigate = useNavigate()
  /** A new project starts with the choice of how: the flat's size, a picture, or nothing. */
  const create = () => void navigate({ to: '/projects/new' })

  return (
    <>
      <main className="flex flex-1 flex-wrap content-start items-start gap-6 pt-6 pb-16">
        <div className="@container flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          <ProjectsToolbar
            isBusy={screen.isBusy}
            newButtonRef={screen.newButtonRef}
            onImport={(file) => void screen.importFile(file)}
            onCreate={create}
          />

          {drafts.waiting && <DraftWaitingNote draft={drafts.waiting} />}

          {screen.error && (
            <p role="alert" className="text-destructive text-sm">
              {screen.error}
            </p>
          )}
          {screen.syncTrouble && screen.listFailure !== 'account' && (
            <p role="status" className="text-muted-foreground text-sm">
              {screen.syncTrouble === 'offline'
                ? m.sync_offline()
                : m.sync_not_sent()}
            </p>
          )}

          {screen.listFailure ? (
            <ErrorState
              message={
                screen.listFailure === 'account'
                  ? m.projects_account_unreachable()
                  : m.projects_storage_error()
              }
              onRetry={screen.retryList}
              className="bg-card rounded-xl border px-6 py-8"
              align="center"
            />
          ) : projects.data === undefined ? (
            <ProjectCardsSkeleton />
          ) : projects.data.length === 0 ? (
            <FirstProject disabled={screen.isBusy} onCreate={create} />
          ) : (
            // One column template at every width, so a card is never wider than the list: without
            // it the implicit column took a long name's full width (mobile audit, finding 3).
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 @lg:grid-cols-2 @3xl:grid-cols-3">
              {projects.data.map((project) => (
                <li key={project.id}>
                  <ProjectCard
                    project={project}
                    syncStatus={screen.syncStatusOf(project.id)}
                    onResolve={() => void screen.askResolve(project)}
                    isRenaming={screen.renamingId === project.id}
                    onStartRename={() => screen.startRename(project.id)}
                    onRename={(name) =>
                      // The field is gone: put the focus back on the project it belonged to.
                      void screen
                        .rename(project.id, name)
                        .then(() => focusProject(project.id))
                    }
                    onDuplicate={() => void screen.duplicate(project)}
                    onExport={() => screen.exportToFile(project)}
                    onExportPdf={() => void screen.exportToPdf(project)}
                    onDelete={() => screen.askDelete(project)}
                    onDownloadRaw={() => void screen.downloadRaw(project.id)}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
        {/* Its place is kept while it is worked out; not beside a list that could not be read. */}
        {start.phase === 'loading' && !screen.listFailure && (
          <GettingStartedSkeleton />
        )}
        {start.isShown && (
          <GettingStarted
            ticks={start.ticks}
            next={start.next}
            onDismiss={() => {
              start.dismiss()
              // The list is gone: the focus goes to the page's first action.
              screen.newButtonRef.current?.focus()
            }}
          />
        )}
      </main>
      <ResolveConflictDialog
        resolving={screen.resolving}
        onCancel={screen.cancelResolve}
        onResolve={screen.resolve}
      />
      <MoveProjectsDialog move={move} />
      <DeleteProjectDialog
        project={screen.deleting}
        onCancel={screen.cancelDelete}
        onConfirm={screen.confirmDelete}
      />
    </>
  )
}
