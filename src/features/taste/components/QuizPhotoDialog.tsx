import { Button } from '#/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '#/components/ui/dialog'
import { photoById, photoPath } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'

/**
 * A photo of the round shown whole and large (the magnifier on `QuizPhoto`), with its description
 * and the way to pick it or take it back, which closes the view. Escape or the close button go
 * back to the magnifier that opened it.
 */
export function QuizPhotoDialog(props: {
  /** The photo shown; null when the view is closed. */
  photoId: string | null
  isPicked: boolean
  /** One of two photos: the picked one cannot be taken back, only the other picked instead. */
  isOneOf: boolean
  onToggle: () => void
  /** The magnifier that opened it: it has the focus again once the view closes (Safari does
   * not focus a button on a tap, so the dialog's own return would go nowhere). */
  returnFocusTo: HTMLElement | null
  onClose: () => void
}) {
  const photo = props.photoId ? photoById(props.photoId) : undefined
  const alt = photo ? (getLocale() === 'cs' ? photo.alt.cs : photo.alt.en) : ''
  return (
    <Dialog
      open={photo !== undefined}
      onOpenChange={(open) => {
        if (!open) props.onClose()
      }}
    >
      {photo && (
        <DialogContent
          closeLabel={m.style_photo_close()}
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            if (!props.returnFocusTo) return
            event.preventDefault()
            props.returnFocusTo.focus()
          }}
          className="gap-3 p-3 pt-12 sm:max-w-3xl sm:p-4 sm:pt-12"
        >
          <img
            src={photoPath(photo.id, 1280)}
            width={1280}
            height={960}
            alt=""
            decoding="async"
            className="bg-muted max-h-[70dvh] w-full rounded-lg object-contain"
          />
          <DialogTitle className="text-base font-normal text-pretty">
            {alt}
          </DialogTitle>
          {!(props.isOneOf && props.isPicked) && (
            <Button
              variant={props.isPicked ? 'secondary' : 'default'}
              className="justify-self-end"
              onClick={() => {
                props.onToggle()
                props.onClose()
              }}
            >
              {props.isPicked ? m.style_photo_unpick() : m.style_photo_pick()}
            </Button>
          )}
        </DialogContent>
      )}
    </Dialog>
  )
}
