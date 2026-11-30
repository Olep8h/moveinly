import { cn } from '#/lib/utils'
import { PlanThumbnail } from './PlanThumbnail'
import type { StoredProject } from '../repository'

/** A project in a dialog's list: its plan in small (in a frame of a fixed size), its name, and a note. */
export function ProjectSummary(props: {
  project: StoredProject
  note: string
  noteClassName?: string
}) {
  const { project } = props
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <span className="bg-background flex h-10 w-14 flex-none items-center justify-center overflow-hidden rounded-sm border">
        {project.plan && (
          <PlanThumbnail plan={project.plan} className="size-full p-0.5" />
        )}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-sm font-semibold">{project.name}</span>
        <span
          className={cn(
            'text-muted-foreground text-[13px]',
            props.noteClassName,
          )}
        >
          {props.note}
        </span>
      </span>
    </span>
  )
}
