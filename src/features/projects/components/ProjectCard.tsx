import { Link } from '@tanstack/react-router'
import { formatArea, planAreas, planBounds } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { PlanThumbnail } from './PlanThumbnail'
import { ProjectCardMenu } from './ProjectCardMenu'
import { RenameField } from './RenameField'
import { SyncStatusLine } from './SyncStatusLine'
import { usePreloadProject } from '../usePreloadProject'
import type { SyncStatus } from '../cloud/sync'
import type { StoredProject } from '../repository'

/** One project in the list: its plan in small, its name, what it holds, and its menu. */
export function ProjectCard(props: {
  project: StoredProject
  /** Where the project stands with the account; null when signed out or not known yet. */
  syncStatus: SyncStatus | null
  onResolve: () => void
  isRenaming: boolean
  onStartRename: () => void
  onRename: (name: string) => void
  onDuplicate: () => void
  onExport: () => void
  onExportPdf: () => void
  onDelete: () => void
  onDownloadRaw: () => void
}) {
  const { project } = props
  const { plan } = project
  const preload = usePreloadProject(project.id)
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
      <div
        data-plan-picture=""
        className="bg-background flex aspect-[4/3] items-center justify-center border-b p-4"
      >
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
                // A1: the editor's code, then the canvas's, load while the card is pointed at or
                // focused, so the project opens without a wait (`usePreloadProject`).
                preload="intent"
                onPointerEnter={preload}
                onFocus={preload}
                className="focus-visible:ring-ring block truncate rounded-sm outline-none after:absolute after:inset-0 focus-visible:ring-2"
              >
                {project.name}
              </Link>
            </h2>
          ) : (
            <h2 className="min-w-0 truncate font-semibold">{project.name}</h2>
          )}
          <ProjectCardMenu
            project={project}
            onStartRename={props.onStartRename}
            onDuplicate={props.onDuplicate}
            onExport={props.onExport}
            onExportPdf={props.onExportPdf}
            onDelete={props.onDelete}
            onDownloadRaw={props.onDownloadRaw}
          />
        </div>

        <SyncStatusLine status={props.syncStatus} onResolve={props.onResolve} />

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
