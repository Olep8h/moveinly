import { ZoomIn } from 'lucide-react'
import { getLocale } from '#/paraglide/runtime'
import { photoById, photoPath } from '#/domain'
import { m } from '#/paraglide/messages'
import { CHOICE_CLASS } from './choiceClass'

/**
 * Two photos a row at every width: on a phone about half the screen wide (a square), from 640 px
 * at most about 370px (4:3, the page is no wider than 768px).
 */
const SIZES = '(min-width: 640px) 370px, 50vw'

/**
 * One photo of a round: a real checkbox (a radio button when it is one of two) whose label is the picture and its description, and a
 * magnifier beside it that shows the whole photo larger (mobile audit, finding 5; owner's answer
 * 10: a round is 2 x 2 on a phone, its photos square, so each can be seen whole on demand).
 */
export function QuizPhoto(props: {
  photoId: string
  isPicked: boolean
  /** One of two photos, of which exactly one is picked. */
  isOneOf?: boolean
  onToggle: () => void
  /** Shows the photo larger; the focus comes back to `from` afterwards. */
  onZoom: (from: HTMLElement) => void
}) {
  const photo = photoById(props.photoId)
  if (!photo) return null
  const alt = getLocale() === 'cs' ? photo.alt.cs : photo.alt.en
  return (
    <div className="relative">
      <label className={CHOICE_CLASS}>
        <img
          src={photoPath(photo.id, 640)}
          srcSet={`${photoPath(photo.id, 640)} 640w, ${photoPath(photo.id, 1280)} 1280w`}
          sizes={SIZES}
          width={640}
          height={480}
          alt={alt}
          decoding="async"
          className="aspect-square w-full object-cover sm:aspect-[4/3]"
        />
        <input
          type={props.isOneOf ? 'radio' : 'checkbox'}
          name={props.isOneOf ? 'one-of-two' : undefined}
          checked={props.isPicked}
          onChange={props.onToggle}
          className="accent-primary absolute top-3 right-3 size-5 cursor-pointer"
        />
      </label>
      {/* Outside the label, so a press on it never picks the photo. */}
      <button
        type="button"
        aria-label={m.style_photo_zoom({ description: alt })}
        title={m.style_photo_zoom({ description: alt })}
        onClick={(event) => props.onZoom(event.currentTarget)}
        className="bg-card/90 text-foreground hover:bg-card focus-visible:ring-ring absolute right-2 bottom-2 flex size-8 items-center justify-center rounded-full shadow-sm outline-none focus-visible:ring-2"
      >
        <ZoomIn className="size-4" aria-hidden="true" />
      </button>
    </div>
  )
}
