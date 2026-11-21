import { useRef, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Copy,
  Download,
  Ellipsis,
  FolderOpen,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react'
import { formatArea, planAreas, planBounds } from '#/domain'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { AccountLink } from '#/features/account/components/AccountLink'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '#/components/ui/alert-dialog'
import { Button } from '#/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { browserStorage, requestPersistentStorage } from '../browserStorage'
import { downloadProject, downloadRawProject, imageFileOf } from '../download'
import { setImportNotice } from '../importNotice'
import { createPendingSaves } from '../pendingSave'
import { MAX_PROJECT_FILE_BYTES, parseProjectFile } from '../projectFile'
import { MAX_PROJECT_NAME_LENGTH } from '../repository'
import { PlanThumbnail } from './PlanThumbnail'
import type { PlanDocument } from '#/domain'
import type { ProjectFileImage, ProjectFileRejection } from '../projectFile'
import { removeProjectSignedOut } from '../cloud/accountSync'
import { useAccountSync } from '../cloud/useAccountSync'
import type { SyncStatus } from '../cloud/sync'
import type { StoredProject } from '../repository'

/** Query key of the project list: invalidated after every change to it. */
export const PROJECTS_QUERY_KEY = ['projects'] as const

const IMPORT_ERROR: Record<ProjectFileRejection, () => string> = {
  'not-json': m.projects_import_error_format,
  'not-a-project': m.projects_import_error_format,
  'newer-version': m.projects_import_error_newer,
  'invalid-plan': m.projects_import_error_invalid,
  'too-large': m.projects_import_error_size,
}

/**
 * The list of projects kept in this browser: open, create, import, rename, duplicate, export, delete.
 * Browser only (it reads IndexedDB): render it inside `ClientOnly`.
 */
export function ProjectsScreen() {
  const { repository, images } = browserStorage()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const newButtonRef = useRef<HTMLButtonElement>(null)
  const [isBusy, setIsBusy] = useState(false)

  /**
   * Runs something that writes to storage: one at a time (a double click must not make two projects),
   * and with a message instead of silence when the browser refuses the write.
   */
  const run = async (action: () => Promise<unknown>) => {
    if (isBusy) return
    setIsBusy(true)
    setImportError(null)
    try {
      await action()
    } catch {
      setImportError(m.projects_action_failed())
    } finally {
      setIsBusy(false)
    }
  }
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<StoredProject | null>(null)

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
  /** The project whose conflict is being settled, and what kind of conflict it is. */
  const [resolving, setResolving] = useState<{
    project: StoredProject
    kind: 'changed' | 'deleted'
  } | null>(null)

  const open = (id: string) =>
    navigate({ to: '/projects/$projectId', params: { projectId: id } })

  const createProject = async () => {
    const project = await repository.create({
      name: m.projects_default_name(),
    })
    requestPersistentStorage()
    await open(project.id)
  }

  /**
   * The plan of an imported project, with its image stored in this browser. If the image cannot
   * be stored (not an image after all, no room), the plan comes in without it.
   */
  const withImportedImage = async (project: {
    plan: PlanDocument
    image?: ProjectFileImage
  }): Promise<PlanDocument> => {
    const { underlay, ...plan } = project.plan
    if (!underlay || !project.image) return plan
    try {
      const added = await images.add(imageFileOf(project.image))
      return added.ok
        ? { ...plan, underlay: { ...underlay, imageId: added.image.id } }
        : plan
    } catch {
      return plan
    }
  }

  const importFile = async (file: File) => {
    // Checked before the file is read: something huge is not a plan.
    const parsed =
      file.size > MAX_PROJECT_FILE_BYTES
        ? ({ ok: false, reason: 'too-large' } as const)
        : parseProjectFile(await file.text(), file.size)
    if (!parsed.ok) {
      setImportError(IMPORT_ERROR[parsed.reason]())
      return
    }
    const project = await repository.create({
      // A file without a name (a bare plan) is called after the file.
      name:
        parsed.project.name ||
        file.name.replace(/(\.moveinly)?\.json$/i, '') ||
        m.projects_default_name(),
      plan: await withImportedImage(parsed.project),
    })
    requestPersistentStorage()
    setImportNotice(project.id, parsed.removed)
    await open(project.id)
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6">
      <header className="flex items-center justify-between py-5">
        <Link
          to="/"
          className="focus-visible:ring-ring rounded-sm text-lg font-semibold tracking-tight outline-none focus-visible:ring-2"
        >
          {m.app_name()}
        </Link>
        <div className="flex items-center gap-3">
          <AccountLink />
          <LocaleSwitcher />
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-6 pt-6 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              {m.projects_title()}
            </h1>
            <p className="text-muted-foreground mt-1 text-pretty">
              {m.projects_subtitle()}
            </p>
          </div>
          <div className="flex gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              data-testid="project-file-input"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0]
                // Reset, so picking the same file again still fires a change.
                event.currentTarget.value = ''
                if (file) void run(() => importFile(file))
              }}
            />
            <Button
              variant="secondary"
              disabled={isBusy}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload />
              {m.projects_import()}
            </Button>
            <Button ref={newButtonRef} onClick={() => void run(createProject)}>
              <Plus />
              {m.projects_new()}
            </Button>
          </div>
        </div>

        {importError && (
          <p role="alert" className="text-destructive text-sm">
            {importError}
          </p>
        )}

        {account.view?.outcome === 'other-account' && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-[#fff4d6] px-4 py-3 text-sm"
          >
            <p className="max-w-2xl text-pretty">
              {m.sync_other_account({ email: account.user?.email ?? '' })}
            </p>
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={() =>
                  void run(async () => {
                    await account.sync?.detach()
                    await account.syncNow()
                  })
                }
              >
                {m.sync_other_account_keep()}
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/account">{m.sync_other_account_leave()}</Link>
              </Button>
            </div>
          </div>
        )}
        {account.user && account.view?.outcome === 'offline' && (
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
          <div className="bg-card flex flex-col items-center gap-3 rounded-xl border px-6 py-16 text-center">
            <FolderOpen
              className="text-muted-foreground size-8"
              aria-hidden="true"
            />
            <h2 className="text-lg font-semibold">
              {m.projects_empty_title()}
            </h2>
            <p className="text-muted-foreground max-w-md text-pretty">
              {m.projects_empty_text()}
            </p>
            <Button className="mt-2" onClick={() => void run(createProject)}>
              <Plus />
              {m.projects_new()}
            </Button>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.data.map((project) => (
              <li key={project.id}>
                <ProjectCard
                  project={project}
                  syncStatus={
                    account.user && account.view?.outcome !== 'other-account'
                      ? (account.view?.statuses[project.id] ?? null)
                      : null
                  }
                  onResolve={async () => {
                    const conflict = await account.sync?.conflictOf(project.id)
                    if (conflict) setResolving({ project, kind: conflict.kind })
                  }}
                  isRenaming={renamingId === project.id}
                  onRename={(name) => {
                    setRenamingId(null)
                    void run(async () => {
                      await repository.rename(project.id, name)
                      await refresh()
                    }).then(() =>
                      // The field is gone: put the focus back on the project it belonged to.
                      document
                        .querySelector<HTMLElement>(
                          `[data-project="${CSS.escape(project.id)}"] a, [data-project="${CSS.escape(project.id)}"] button`,
                        )
                        ?.focus(),
                    )
                  }}
                  onStartRename={() => setRenamingId(project.id)}
                  onDuplicate={() =>
                    run(async () => {
                      await repository.duplicate(
                        project.id,
                        m
                          .projects_copy_name({ name: project.name })
                          .slice(0, MAX_PROJECT_NAME_LENGTH),
                      )
                      await refresh()
                    })
                  }
                  onExport={() => {
                    if (project.plan)
                      void downloadProject(project.name, project.plan, images)
                  }}
                  onDelete={() => setDeleting(project)}
                  onDownloadRaw={() =>
                    run(async () => {
                      const raw = await repository.getRaw(project.id)
                      if (raw) downloadRawProject(raw.name, raw.plan)
                    })
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </main>

      <AlertDialog
        open={resolving !== null}
        onOpenChange={(isOpen) => !isOpen && setResolving(null)}
      >
        <AlertDialogContent>
          <AlertDialogTitle>
            {resolving?.kind === 'deleted'
              ? m.sync_resolve_deleted_title({ name: resolving.project.name })
              : m.sync_resolve_title({ name: resolving?.project.name ?? '' })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {resolving?.kind === 'deleted'
              ? m.sync_resolve_deleted_text()
              : m.sync_resolve_text()}
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>{m.editor_cancel()}</AlertDialogCancel>
            {(['take-theirs', 'keep-mine-as-copy'] as const).map((choice) => (
              <AlertDialogAction
                key={choice}
                onClick={() => {
                  if (!resolving) return
                  const { id } = resolving.project
                  void run(async () => {
                    const isDone = await account.sync?.resolve(id, choice)
                    if (!isDone) throw new Error('not resolved')
                    await refresh()
                  })
                }}
              >
                {resolving?.kind === 'deleted'
                  ? choice === 'take-theirs'
                    ? m.sync_resolve_deleted_delete()
                    : m.sync_resolve_deleted_keep()
                  : choice === 'take-theirs'
                    ? m.sync_resolve_theirs()
                    : m.sync_resolve_copy()}
              </AlertDialogAction>
            ))}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setDeleting(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogTitle>
            {m.projects_delete_title({ name: deleting?.name ?? '' })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {m.projects_delete_text()}
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>{m.editor_cancel()}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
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
              }}
            >
              {m.projects_delete()}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function ProjectCard(props: {
  project: StoredProject
  /** Where the project stands with the account; null when signed out or not known yet. */
  syncStatus: SyncStatus | null
  onResolve: () => void
  isRenaming: boolean
  onStartRename: () => void
  onRename: (name: string) => void
  onDuplicate: () => void
  onExport: () => void
  onDelete: () => void
  onDownloadRaw: () => void
}) {
  const { project } = props
  const { plan } = project
  const locale = getLocale()
  const changed = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(project.updatedAt)

  return (
    <article
      data-project={project.id}
      className="bg-card hover:border-foreground/20 relative flex h-full flex-col overflow-hidden rounded-xl border transition-colors"
    >
      <div className="bg-background flex aspect-[4/3] items-center justify-center border-b p-4">
        {plan && planBounds(plan) ? (
          <PlanThumbnail plan={plan} className="size-full" />
        ) : (
          <span className="text-muted-foreground text-sm">
            {plan ? m.projects_empty_plan() : ''}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1 p-4">
        <div className="flex items-start justify-between gap-2">
          {props.isRenaming ? (
            <RenameField name={project.name} onDone={props.onRename} />
          ) : plan ? (
            <h2 className="min-w-0 font-semibold">
              {/* The link covers the whole card; the menu button sits above it. */}
              <Link
                to="/projects/$projectId"
                params={{ projectId: project.id }}
                aria-label={m.projects_open({ name: project.name })}
                className="focus-visible:ring-ring block truncate rounded-sm outline-none after:absolute after:inset-0 focus-visible:ring-2"
              >
                {project.name}
              </Link>
            </h2>
          ) : (
            <h2 className="min-w-0 truncate font-semibold">{project.name}</h2>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                className="relative z-10 -mr-1 shrink-0"
                aria-label={m.projects_actions({ name: project.name })}
              >
                <Ellipsis />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {plan && (
                <>
                  <DropdownMenuItem onSelect={props.onStartRename}>
                    <Pencil />
                    {m.projects_rename()}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={props.onDuplicate}>
                    <Copy />
                    {m.projects_duplicate()}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={props.onExport}>
                    <Download />
                    <span className="flex flex-col">{m.projects_export()}</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              {project.problem === 'damaged' && (
                <>
                  <DropdownMenuItem onSelect={props.onDownloadRaw}>
                    <Download />
                    {m.projects_download_raw()}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuItem variant="destructive" onSelect={props.onDelete}>
                <Trash2 />
                {m.projects_delete()}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {props.syncStatus === 'conflict' ? (
          <p className="relative z-10 flex flex-wrap items-center gap-2 text-sm text-[#8a5200]">
            {m.sync_status_conflict()}
            <Button size="xs" variant="outline" onClick={props.onResolve}>
              {m.sync_resolve()}
            </Button>
          </p>
        ) : props.syncStatus === 'problem' ? (
          <p className="text-sm text-[#8a5200]">{m.sync_status_problem()}</p>
        ) : props.syncStatus === 'pending' || props.syncStatus === 'local' ? (
          <p className="text-muted-foreground text-xs">
            {m.sync_status_pending()}
          </p>
        ) : props.syncStatus === 'synced' ? (
          <p className="text-muted-foreground text-xs">
            {m.sync_status_synced()}
          </p>
        ) : null}

        {plan ? (
          <p className="text-muted-foreground text-sm">
            {m.projects_rooms_count({ count: plan.rooms.length })}
            {plan.rooms.length > 0 &&
              ` · ${formatArea(planAreas(plan).indoor, locale)}`}
            {plan.items.length > 0 &&
              ` · ${m.projects_items_count({ count: plan.items.length })}`}
          </p>
        ) : (
          <p className="text-destructive text-sm text-pretty">
            {project.problem === 'damaged'
              ? m.projects_problem_damaged()
              : m.projects_problem_newer()}
          </p>
        )}
        <p className="text-muted-foreground mt-auto pt-2 text-xs">
          {m.projects_updated({ when: changed })}
        </p>
      </div>
    </article>
  )
}

/** The name of a project being renamed in place: Enter or leaving the field applies, Escape cancels. */
function RenameField(props: { name: string; onDone: (name: string) => void }) {
  const [text, setText] = useState(props.name)
  return (
    <input
      // The field replaces the title the user asked to rename.
      autoFocus
      type="text"
      value={text}
      maxLength={MAX_PROJECT_NAME_LENGTH}
      aria-label={m.projects_name_label()}
      className="border-input focus-visible:ring-ring relative z-10 h-7 min-w-0 flex-1 rounded-md border px-1.5 text-sm font-semibold outline-none focus-visible:ring-2"
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setText(event.currentTarget.value)}
      onBlur={() => props.onDone(text)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
        else if (event.key === 'Escape') props.onDone(props.name)
      }}
    />
  )
}
