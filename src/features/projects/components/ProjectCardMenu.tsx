import { Copy, Download, Ellipsis, Pencil, Trash2 } from 'lucide-react'
import { Button } from '#/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { m } from '#/paraglide/messages'
import type { StoredProject } from '../repository'

/** What can be done with a project, behind the button in the corner of its card. */
export function ProjectCardMenu(props: {
  project: StoredProject
  onStartRename: () => void
  onDuplicate: () => void
  onExport: () => void
  onDelete: () => void
  onDownloadRaw: () => void
}) {
  const { project } = props
  return (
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
        {project.plan && (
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
  )
}
