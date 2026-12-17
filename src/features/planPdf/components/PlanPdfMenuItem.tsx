import { FileText } from 'lucide-react'
import { DropdownMenuItem } from '#/components/ui/dropdown-menu'
import { m } from '#/paraglide/messages'

/** "Plan as PDF" in a menu, with a line on what it is; off, with the reason, while nothing is drawn. */
export function PlanPdfMenuItem(props: {
  canPrint: boolean
  onSelect: () => void
}) {
  return (
    <DropdownMenuItem disabled={!props.canPrint} onSelect={props.onSelect}>
      <FileText />
      <span className="flex flex-col">
        {m.plan_pdf_action()}
        <span className="text-muted-foreground text-xs">
          {props.canPrint ? m.plan_pdf_note() : m.plan_pdf_empty()}
        </span>
      </span>
    </DropdownMenuItem>
  )
}
