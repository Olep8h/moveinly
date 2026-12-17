import { Download, FileJson } from 'lucide-react'
import { Button } from '#/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { PlanPdfMenuItem } from '#/features/planPdf/components/PlanPdfMenuItem'
import { hasSomethingToPrint } from '#/features/planPdf/hasSomethingToPrint'
import { warmUpPlanPdf } from '#/features/planPdf/planPdf'
import { m } from '#/paraglide/messages'

/** "Export" in the project's bar: the plan to print, or the project's own file. */
export function ExportMenu(props: {
  isMakingPdf: boolean
  onExportPdf: () => void
  onExportFile: () => void
}) {
  const canPrint = useEditor((state) => hasSomethingToPrint(state.plan))
  return (
    // Not modal, like the canvas's menu: a modal one hides the whole editor from a screen reader
    // while everything in it can still take the focus.
    <DropdownMenu
      modal={false}
      onOpenChange={(isOpen) => isOpen && warmUpPlanPdf()}
    >
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          title={m.plan_pdf_menu()}
          aria-busy={props.isMakingPdf}
        >
          <Download />
          {/* Under 1536 px only the icon (its name stays for a screen reader). */}
          <span className="sr-only 2xl:not-sr-only">{m.plan_pdf_menu()}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-w-80">
        <PlanPdfMenuItem canPrint={canPrint} onSelect={props.onExportPdf} />
        <DropdownMenuItem onSelect={props.onExportFile}>
          <FileJson />
          <span className="flex flex-col">
            {m.projects_export()}
            <span className="text-muted-foreground text-xs">
              {m.projects_export_note()}
            </span>
          </span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
