import { useRef } from 'react'
import { Copy, Download, Ellipsis, Pencil, Trash2 } from 'lucide-react'
import { Button } from '#/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { PlanPdfMenuItem } from '#/features/planPdf/components/PlanPdfMenuItem'
import { hasSomethingToPrint } from '#/features/planPdf/hasSomethingToPrint'
import { warmUpPlanPdf } from '#/features/planPdf/planPdf'
import { m } from '#/paraglide/messages'
import type { StoredProject } from '../repository'

/** What can be done with a project, behind the button in the corner of its card. */
export function ProjectCardMenu(props: {
  project: StoredProject
  onStartRename: () => void
  onDuplicate: () => void
  onExport: () => void
  onExportPdf: () => void
  onDelete: () => void
  onDownloadRaw: () => void
}) {
  const { project } = props
  // The menu puts the focus back on its button a moment after it closes (and holds it inside until then),
  // which would take it from the name field at once: the field appears only when the menu has let go.
  const renameChosen = useRef(false)
  return (
    <DropdownMenu onOpenChange={(isOpen) => isOpen && warmUpPlanPdf()}>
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
      <DropdownMenuContent
        align="end"
        onCloseAutoFocus={(event) => {
          if (!renameChosen.current) return
          renameChosen.current = false
          event.preventDefault()
          props.onStartRename()
        }}
      >
        {project.plan && (
          <>
            <DropdownMenuItem
              onSelect={() => {
                renameChosen.current = true
              }}
            >
              <Pencil />
              {m.projects_rename()}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={props.onDuplicate}>
              <Copy />
              {m.projects_duplicate()}
            </DropdownMenuItem>
            <PlanPdfMenuItem
              canPrint={hasSomethingToPrint(project.plan)}
              onSelect={props.onExportPdf}
            />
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
