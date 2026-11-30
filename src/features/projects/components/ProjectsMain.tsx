import { m } from '#/paraglide/messages'
import { useMoveProjects } from '../useMoveProjects'
import { useProjectsScreen } from '../useProjectsScreen'
import { DeleteProjectDialog } from './DeleteProjectDialog'
import { MoveProjectsDialog } from './MoveProjectsDialog'
import { ProjectCard } from './ProjectCard'
import { ProjectsEmpty } from './ProjectsEmpty'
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

  return (
    <>
      <main className="flex flex-1 flex-col gap-6 pt-6 pb-16">
        <ProjectsToolbar
          isBusy={screen.isBusy}
          newButtonRef={screen.newButtonRef}
          onImport={(file) => void screen.importFile(file)}
          onCreate={() => void screen.create()}
        />

        {screen.error && (
          <p role="alert" className="text-destructive text-sm">
            {screen.error}
          </p>
        )}
        {screen.isOffline && (
          <p role="status" className="text-muted-foreground text-sm">
            {m.sync_offline()}
          </p>
        )}

        {projects.isPending ? (
          <p role="status" className="text-muted-foreground">
            {m.projects_loading()}
          </p>
        ) : projects.isError ? (
          <p role="alert" className="text-destructive">
            {m.projects_storage_error()}
          </p>
        ) : projects.data.length === 0 ? (
          <ProjectsEmpty onCreate={() => void screen.create()} />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                  onDelete={() => screen.askDelete(project)}
                  onDownloadRaw={() => void screen.downloadRaw(project.id)}
                />
              </li>
            ))}
          </ul>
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
