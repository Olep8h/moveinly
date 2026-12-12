import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '#/components/ui/sheet'
import { m } from '#/paraglide/messages'
import { CataloguePanel } from '../components/CataloguePanel'
import { focusPhoneSheet } from './PhoneSheet'

/**
 * "Add furniture" on a phone: the editor's furniture list (search, the pieces by room) in a sheet
 * the height of the screen. A piece picked goes to the middle of the view, selected, and the sheet
 * closes: the focus goes to the new piece's sheet.
 */
export function FurnitureSheet(props: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent
        side="bottom"
        closeLabel={m.editor_phone_sheet_close()}
        data-testid="furniture-sheet"
        className="h-[calc(100dvh-2rem)] gap-2 p-3 [&_input]:text-base"
        // Not into the search: on a phone that would bring up the keyboard over the list.
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          if (event.currentTarget instanceof HTMLElement)
            event.currentTarget.focus()
        }}
        onCloseAutoFocus={(event) => {
          // A piece was added: its own sheet is there now, and takes the focus.
          if (document.querySelector('[data-phone-sheet]')) {
            event.preventDefault()
            focusPhoneSheet()
          }
        }}
      >
        <SheetTitle className="px-1 pr-10">
          {m.editor_phone_add_furniture()}
        </SheetTitle>
        <SheetDescription className="sr-only">
          {m.editor_phone_catalogue_help()}
        </SheetDescription>
        <div className="flex min-h-0 flex-1 flex-col">
          <CataloguePanel
            help={m.editor_phone_catalogue_help()}
            onAdded={() => props.onOpenChange(false)}
          />
        </div>
      </SheetContent>
    </Sheet>
  )
}
